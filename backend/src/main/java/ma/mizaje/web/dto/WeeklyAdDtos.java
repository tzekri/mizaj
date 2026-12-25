package ma.mizaje.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

/** Pub de la semaine : requêtes et réponses JSON. */
public final class WeeklyAdDtos {

	private WeeklyAdDtos() {
	}

	/** Pub affichée sur la page /promo. images : adresses des photos, à faire défiler ; image : la première. */
	public record WeeklyAdPublic(long id, String title, String description, String image, List<String> images, LocalDate endsOn) {
	}

	/** Photo d'une pub. id : 0 pour l'affiche unique d'une ancienne pub. */
	public record PhotoView(long id, String url) {
	}

	/** Pub vue par l'administrateur ; status : CURRENT (affichée, défile avec les autres pubs en cours), SCHEDULED (à venir), ENDED, PAUSED, NO_IMAGE. */
	public record WeeklyAdView(long id, String title, String description, LocalDate startsOn, LocalDate endsOn, boolean active,
			String status, String image, List<PhotoView> photos) {
	}

	/** Photo déjà enregistrée (id) ou nouvelle photo en « data URL » (JPEG, PNG ou WebP). */
	public record PhotoInput(Long id, @Size(max = 4_000_000) String data) {
	}

	/** photos : toutes les photos de la pub, dans l'ordre d'affichage ; null garde les photos actuelles. */
	public record WeeklyAdRequest(
			@NotBlank @Size(max = 60) String title,
			@Size(max = 160) String description,
			@NotNull LocalDate startsOn,
			@NotNull LocalDate endsOn,
			boolean active,
			@Size(max = 8, message = "8 photos au maximum") List<@Valid @NotNull PhotoInput> photos) {
	}

	/** Affiche à servir telle quelle. */
	public record WeeklyAdImage(byte[] data, String type) {
	}
}
