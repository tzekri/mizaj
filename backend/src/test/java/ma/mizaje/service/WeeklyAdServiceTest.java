package ma.mizaje.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyIterable;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import ma.mizaje.domain.WeeklyAd;
import ma.mizaje.domain.WeeklyAdPhoto;
import ma.mizaje.domain.WeeklyAdPicture;
import ma.mizaje.repo.WeeklyAdPhotoRepository;
import ma.mizaje.repo.WeeklyAdPictureRepository;
import ma.mizaje.repo.WeeklyAdRepository;
import ma.mizaje.web.ApiException;
import ma.mizaje.web.dto.WeeklyAdDtos.PhotoInput;
import ma.mizaje.web.dto.WeeklyAdDtos.WeeklyAdRequest;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class WeeklyAdServiceTest {

	private static final ZoneId ZONE = ZoneId.of("Africa/Casablanca");
	private static final Instant NOW = Instant.parse("2026-11-25T12:00:00Z"); // mercredi
	private static final LocalDate TODAY = LocalDate.of(2026, 11, 25);
	private static long nextId = 1;

	private static WeeklyAd ad(String title, LocalDate from, LocalDate to, boolean active, boolean image) {
		WeeklyAd a = new WeeklyAd(NOW);
		ReflectionTestUtils.setField(a, "id", nextId++);
		a.update(title, null, from, to, active, NOW);
		if (image) {
			a.setImageType("image/jpeg", NOW);
		}
		return a;
	}

	private static WeeklyAdService service(List<WeeklyAd> all) {
		WeeklyAdRepository ads = mock(WeeklyAdRepository.class);
		when(ads.findAllByOrderByStartsOnDescIdDesc()).thenReturn(all);
		return new WeeklyAdService(ads, mock(WeeklyAdPictureRepository.class), mock(WeeklyAdPhotoRepository.class), Clock.fixed(NOW, ZONE), ZONE);
	}

	@Test
	void pageShowsThisWeeksAdAmongPastAndScheduledOnes() {
		LocalDate monday = TODAY.minusDays(2);
		WeeklyAdService s = service(List.of(
				ad("Semaine prochaine", monday.plusDays(7), monday.plusDays(13), true, true),
				ad("Affogato", monday, monday.plusDays(6), true, true),
				ad("Semaine dernière", monday.minusDays(7), monday.minusDays(1), true, true)));
		assertEquals("Affogato", s.current().orElseThrow().title());
		assertEquals(List.of("SCHEDULED", "CURRENT", "ENDED"), s.list().stream().map(v -> v.status()).toList());
	}

	@Test
	void overlappingAdsAreAllShownOldestFirst() {
		WeeklyAdService s = service(List.of(
				ad("Cookie", TODAY, TODAY.plusDays(6), true, true),
				ad("Affogato", TODAY.minusDays(2), TODAY.plusDays(4), true, true),
				ad("En pause", TODAY, TODAY, false, true)));
		assertEquals(List.of("Affogato", "Cookie"), s.currentAll().stream().map(a -> a.title()).toList());
		assertEquals(List.of("CURRENT", "CURRENT", "PAUSED"), s.list().stream().map(v -> v.status()).toList());
	}

	@Test
	void pausedOrImagelessAdsAreNotShown() {
		WeeklyAdService s = service(List.of(
				ad("En pause", TODAY, TODAY, false, true),
				ad("Sans affiche", TODAY, TODAY, true, false)));
		assertTrue(s.current().isEmpty());
	}

	@Test
	void anAdNeedsItsPicture() {
		WeeklyAdService s = service(List.of());
		assertThrows(ApiException.class, () -> s.create(new WeeklyAdRequest("Affogato", null, TODAY, TODAY.plusDays(6), true, null)));
		assertThrows(ApiException.class, () -> s.create(new WeeklyAdRequest("Affogato", null, TODAY, TODAY.plusDays(6), true, List.of())));
	}

	private static WeeklyAdPhoto photo(long id, long adId, int position) {
		WeeklyAdPhoto p = new WeeklyAdPhoto(adId, position, "image/jpeg", new byte[] {(byte) id});
		ReflectionTestUtils.setField(p, "id", id);
		return p;
	}

	@Test
	void photosFollowTheListSentByTheAdmin() {
		WeeklyAd a = ad("Affogato", TODAY, TODAY, true, true);
		WeeklyAdRepository ads = mock(WeeklyAdRepository.class);
		WeeklyAdPhotoRepository photos = mock(WeeklyAdPhotoRepository.class);
		when(ads.findById(a.getId())).thenReturn(Optional.of(a));
		when(ads.save(a)).thenReturn(a);
		when(ads.findAllByOrderByStartsOnDescIdDesc()).thenReturn(List.of(a));
		WeeklyAdPhoto one = photo(501, a.getId(), 0), two = photo(502, a.getId(), 1);
		when(photos.findByAdIdOrderByPositionAscIdAsc(a.getId())).thenReturn(List.of(one, two));
		List<WeeklyAdPhoto> saved = new ArrayList<>(), deleted = new ArrayList<>();
		when(photos.saveAll(anyIterable())).thenAnswer(i -> { i.<Iterable<WeeklyAdPhoto>>getArgument(0).forEach(saved::add); return saved; });
		org.mockito.Mockito.doAnswer(i -> { i.<Iterable<WeeklyAdPhoto>>getArgument(0).forEach(deleted::add); return null; })
				.when(photos).deleteAll(anyIterable());
		WeeklyAdService s = new WeeklyAdService(ads, mock(WeeklyAdPictureRepository.class), photos, Clock.fixed(NOW, ZONE), ZONE);

		// Nouvelle photo en premier, la deuxième gardée, la première retirée
		s.update(a.getId(), new WeeklyAdRequest("Affogato", null, TODAY, TODAY, true,
				List.of(new PhotoInput(null, "data:image/png;base64,AAAA"), new PhotoInput(502L, null))));
		assertEquals(List.of("image/png", "image/jpeg"), saved.stream().map(WeeklyAdPhoto::getType).toList());
		assertEquals(1, two.getPosition());
		assertEquals(List.of(one), deleted);
		assertEquals("image/png", a.getImageType());

		// La photo d'une autre pub est refusée
		assertThrows(ApiException.class, () -> s.update(a.getId(),
				new WeeklyAdRequest("Affogato", null, TODAY, TODAY, true, List.of(new PhotoInput(999L, null)))));
	}

	@Test
	void theFormerSinglePosterIsKeptAsAPhoto() {
		WeeklyAd a = ad("Affogato", TODAY, TODAY, true, true);
		WeeklyAdRepository ads = mock(WeeklyAdRepository.class);
		WeeklyAdPhotoRepository photos = mock(WeeklyAdPhotoRepository.class);
		WeeklyAdPictureRepository pictures = mock(WeeklyAdPictureRepository.class);
		WeeklyAdPicture poster = new WeeklyAdPicture(a.getId(), new byte[] {7});
		when(ads.findById(a.getId())).thenReturn(Optional.of(a));
		when(ads.save(a)).thenReturn(a);
		when(ads.findAllByOrderByStartsOnDescIdDesc()).thenReturn(List.of(a));
		when(pictures.findById(a.getId())).thenReturn(Optional.of(poster));
		List<WeeklyAdPhoto> saved = new ArrayList<>();
		when(photos.saveAll(any())).thenAnswer(i -> { i.<Iterable<WeeklyAdPhoto>>getArgument(0).forEach(saved::add); return saved; });
		WeeklyAdService s = new WeeklyAdService(ads, pictures, photos, Clock.fixed(NOW, ZONE), ZONE);
		assertEquals(0, s.list().get(0).photos().get(0).id());
		assertEquals(1, s.currentAll().get(0).images().size());

		s.update(a.getId(), new WeeklyAdRequest("Affogato", null, TODAY, TODAY, true,
				List.of(new PhotoInput(0L, null), new PhotoInput(null, "data:image/png;base64,AAAA"))));
		assertEquals(2, saved.size());
		assertEquals(7, saved.get(0).getData()[0]);
		verify(pictures).delete(poster);
	}
}
