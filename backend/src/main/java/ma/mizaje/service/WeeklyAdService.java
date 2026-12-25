package ma.mizaje.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import ma.mizaje.domain.WeeklyAd;
import ma.mizaje.domain.WeeklyAdPhoto;
import ma.mizaje.repo.WeeklyAdPhotoRepository;
import ma.mizaje.repo.WeeklyAdPictureRepository;
import ma.mizaje.repo.WeeklyAdRepository;
import ma.mizaje.web.ApiException;
import ma.mizaje.web.dto.WeeklyAdDtos.PhotoInput;
import ma.mizaje.web.dto.WeeklyAdDtos.PhotoView;
import ma.mizaje.web.dto.WeeklyAdDtos.WeeklyAdImage;
import ma.mizaje.web.dto.WeeklyAdDtos.WeeklyAdPublic;
import ma.mizaje.web.dto.WeeklyAdDtos.WeeklyAdRequest;
import ma.mizaje.web.dto.WeeklyAdDtos.WeeklyAdView;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Pub de la semaine : celle du jour pour la page /promo, et la programmation des semaines par l'administrateur. */
@Service
public class WeeklyAdService {

	/** Identifiant, dans l'administration, de l'affiche unique d'une ancienne pub. */
	static final long LEGACY_PHOTO = 0;

	private final WeeklyAdRepository ads;
	private final WeeklyAdPictureRepository pictures;
	private final WeeklyAdPhotoRepository photos;
	private final Clock clock;
	private final ZoneId zone;

	public WeeklyAdService(WeeklyAdRepository ads, WeeklyAdPictureRepository pictures, WeeklyAdPhotoRepository photos, Clock clock, ZoneId appZone) {
		this.ads = ads;
		this.pictures = pictures;
		this.photos = photos;
		this.clock = clock;
		this.zone = appZone;
	}

	/** Pub affichée aujourd'hui : active, avec une affiche, dans sa période ; la plus récente si plusieurs se chevauchent. */
	@Transactional(readOnly = true)
	public Optional<WeeklyAdPublic> current() {
		LocalDate today = today();
		Map<Long, List<PhotoView>> byAd = photosByAd();
		return ads.findAllByOrderByStartsOnDescIdDesc().stream()
				.filter(a -> "CURRENT".equals(status(a, today)))
				.findFirst()
				.map(a -> toPublic(a, byAd));
	}

	/** Toutes les pubs affichées aujourd'hui, dans l'ordre de leur début : la page /promo les fait défiler. */
	@Transactional(readOnly = true)
	public List<WeeklyAdPublic> currentAll() {
		LocalDate today = today();
		Map<Long, List<PhotoView>> byAd = photosByAd();
		List<WeeklyAd> all = new ArrayList<>(ads.findAllByOrderByStartsOnDescIdDesc());
		java.util.Collections.reverse(all);
		return all.stream().filter(a -> "CURRENT".equals(status(a, today))).map(a -> toPublic(a, byAd)).toList();
	}

	private static WeeklyAdPublic toPublic(WeeklyAd a, Map<Long, List<PhotoView>> byAd) {
		List<String> images = photosOf(a, byAd).stream().map(PhotoView::url).toList();
		return new WeeklyAdPublic(a.getId(), a.getTitle(), a.getDescription(), images.get(0), images, a.getEndsOn());
	}

	@Transactional(readOnly = true)
	public WeeklyAdImage image(long id) {
		WeeklyAd ad = ad(id);
		// Ancienne adresse encore ouverte sur un écran après le passage aux photos multiples : la première photo
		return pictures.findById(id).map(p -> new WeeklyAdImage(p.getData(), ad.getImageType()))
				.or(() -> photos.findFirstByAdIdOrderByPositionAscIdAsc(id).map(p -> new WeeklyAdImage(p.getData(), p.getType())))
				.orElseThrow(() -> ApiException.notFound("Pas d'affiche."));
	}

	@Transactional(readOnly = true)
	public WeeklyAdImage photo(long photoId) {
		return photos.findById(photoId).map(p -> new WeeklyAdImage(p.getData(), p.getType()))
				.orElseThrow(() -> ApiException.notFound("Photo introuvable."));
	}

	// --- Administration ---

	@Transactional(readOnly = true)
	public List<WeeklyAdView> list() {
		LocalDate today = today();
		Map<Long, List<PhotoView>> byAd = photosByAd();
		// Toutes les pubs en cours sont affichées : elles défilent l'une après l'autre sur /promo
		return ads.findAllByOrderByStartsOnDescIdDesc().stream()
				.map(a -> {
					List<PhotoView> own = photosOf(a, byAd);
					return new WeeklyAdView(a.getId(), a.getTitle(), a.getDescription(), a.getStartsOn(), a.getEndsOn(), a.isActive(),
							status(a, today), own.isEmpty() ? null : own.get(0).url(), own);
				})
				.toList();
	}

	@Transactional
	public WeeklyAdView create(WeeklyAdRequest req) {
		if (req.photos() == null) {
			throw ApiException.badRequest("Ajoutez au moins une photo.");
		}
		return save(new WeeklyAd(Instant.now(clock)), req);
	}

	@Transactional
	public WeeklyAdView update(long id, WeeklyAdRequest req) {
		return save(ad(id), req);
	}

	@Transactional
	public void delete(long id) {
		WeeklyAd ad = ad(id);
		pictures.findById(id).ifPresent(pictures::delete);
		photos.deleteAll(photos.findByAdIdOrderByPositionAscIdAsc(id));
		ads.delete(ad);
	}

	// --- Outils ---

	private WeeklyAdView save(WeeklyAd ad, WeeklyAdRequest req) {
		if (req.endsOn().isBefore(req.startsOn())) {
			throw ApiException.badRequest("La date de fin est avant la date de début.");
		}
		Instant now = Instant.now(clock);
		String description = req.description() == null || req.description().isBlank() ? null : req.description().trim();
		ad.update(req.title().trim(), description, req.startsOn(), req.endsOn(), req.active(), now);
		WeeklyAd saved = ads.save(ad); // nouvelle pub : l'affiche a besoin de son identifiant
		if (req.photos() != null) {
			saved.setImageType(savePhotos(saved, req.photos()), now);
		}
		return list().stream().filter(v -> v.id() == saved.getId()).findFirst().orElseThrow();
	}

	/** Garde, ajoute, range et retire les photos pour suivre exactement la liste reçue ; renvoie le type de la première. */
	private String savePhotos(WeeklyAd ad, List<PhotoInput> wanted) {
		if (wanted.isEmpty()) {
			throw ApiException.badRequest("Ajoutez au moins une photo.");
		}
		Map<Long, WeeklyAdPhoto> existing = photos.findByAdIdOrderByPositionAscIdAsc(ad.getId()).stream()
				.collect(Collectors.toMap(WeeklyAdPhoto::getId, Function.identity()));
		List<WeeklyAdPhoto> kept = new ArrayList<>();
		for (PhotoInput in : wanted) {
			int position = kept.size();
			WeeklyAdPhoto photo;
			if (in.id() == null) {
				DataImages.Decoded image = DataImages.decode(in.data() == null ? "" : in.data().trim());
				photo = new WeeklyAdPhoto(ad.getId(), position, image.type(), image.data());
			} else if (in.id() == LEGACY_PHOTO) {
				byte[] data = pictures.findById(ad.getId()).orElseThrow(WeeklyAdService::photosChanged).getData();
				photo = new WeeklyAdPhoto(ad.getId(), position, ad.getImageType(), data);
			} else {
				photo = existing.remove(in.id());
				if (photo == null) {
					throw photosChanged();
				}
				photo.setPosition(position);
			}
			kept.add(photo);
		}
		photos.deleteAll(existing.values());
		pictures.findById(ad.getId()).ifPresent(pictures::delete);
		photos.saveAll(kept);
		return kept.get(0).getType();
	}

	private static ApiException photosChanged() {
		return ApiException.badRequest("Les photos ont changé entre-temps : rechargez la page et recommencez.");
	}

	private Map<Long, List<PhotoView>> photosByAd() {
		return photos.refs().stream().collect(Collectors.groupingBy(WeeklyAdPhotoRepository.Ref::adId,
				Collectors.mapping(r -> new PhotoView(r.id(), "/api/public/weekly-ad/photo/" + r.id()), Collectors.toList())));
	}

	/** Photos de la pub ; à défaut, l'affiche unique d'avant les photos multiples. */
	private static List<PhotoView> photosOf(WeeklyAd a, Map<Long, List<PhotoView>> byAd) {
		List<PhotoView> own = byAd.getOrDefault(a.getId(), List.of());
		if (!own.isEmpty() || !a.hasImage()) {
			return own;
		}
		return List.of(new PhotoView(LEGACY_PHOTO, "/api/public/weekly-ad/" + a.getId() + "/image?v=" + a.getUpdatedAt().toEpochMilli()));
	}

	static String status(WeeklyAd a, LocalDate today) {
		if (!a.hasImage()) {
			return "NO_IMAGE";
		}
		if (!a.isActive()) {
			return "PAUSED";
		}
		if (today.isBefore(a.getStartsOn())) {
			return "SCHEDULED";
		}
		return today.isAfter(a.getEndsOn()) ? "ENDED" : "CURRENT";
	}

	private WeeklyAd ad(long id) {
		return ads.findById(id).orElseThrow(() -> ApiException.notFound("Pub introuvable."));
	}

	private LocalDate today() {
		return LocalDate.now(clock.withZone(zone));
	}
}
