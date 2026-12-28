package ma.mizaje.loyalty;

import java.time.LocalDate;
import java.util.Map;
import ma.mizaje.web.dto.LoyaltyDtos.LoyaltyStats;
import ma.mizaje.web.dto.LoyaltyDtos.StampLog;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Tableau de bord de la carte de fidélité (administrateur). */
@RestController
public class LoyaltyStatsController {

	private final LoyaltyStatsService stats;

	public LoyaltyStatsController(LoyaltyStatsService stats) {
		this.stats = stats;
	}

	@GetMapping("/api/admin/loyalty")
	LoyaltyStats stats(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(required = false) String shop) {
		return stats.stats(from, to, shop);
	}

	/** Journal des tampons d'une journée (aujourd'hui par défaut). */
	@GetMapping("/api/admin/loyalty/log")
	StampLog log(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
		return stats.log(date);
	}

	/** Relance par notification ; devices = 0 si le client ne les a pas activées. */
	@PostMapping("/api/admin/loyalty/{customerId}/remind")
	Map<String, Integer> remind(@PathVariable long customerId) {
		return Map.of("devices", stats.remind(customerId));
	}
}
