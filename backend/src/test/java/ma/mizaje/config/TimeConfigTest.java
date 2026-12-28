package ma.mizaje.config;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class TimeConfigTest {

	/** Le Maroc est à GMT depuis le 20 septembre 2026, même si la version de Java l'ignore. */
	@Test
	void theDayChangesAtMidnightInMorocco() {
		var zone = new TimeConfig().appZone("Africa/Casablanca");
		assertEquals(LocalDate.of(2026, 12, 28), Instant.parse("2026-12-28T23:30:00Z").atZone(zone).toLocalDate());
		assertEquals(LocalDate.of(2026, 12, 29), Instant.parse("2026-12-29T00:00:00Z").atZone(zone).toLocalDate());
	}
}
