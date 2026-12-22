package ma.mizaje.raffle;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import ma.mizaje.raffle.RaffleService.RaffleView;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Tombola sur les tickets de caisse (administrateur). */
@RestController
@RequestMapping("/api/admin/raffles")
public class RaffleController {

	/** tickets : nombre de tickets en jeu ; firstTicket : numéro du premier (1 le plus souvent). */
	public record RaffleRequest(@NotBlank @Size(max = 80) String prize, @Min(2) @Max(100_000) int tickets,
			@Min(1) @Max(RaffleService.MAX_TICKET) int firstTicket) {
	}

	private final RaffleService raffles;

	public RaffleController(RaffleService raffles) {
		this.raffles = raffles;
	}

	@GetMapping
	List<RaffleView> list() {
		return raffles.list();
	}

	@PostMapping
	RaffleView create(@Valid @RequestBody RaffleRequest req) {
		return raffles.create(req.prize(), req.tickets(), req.firstTicket());
	}

	@PostMapping("/{id}/draw")
	RaffleView drawAgain(@PathVariable long id) {
		return raffles.drawAgain(id);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@PathVariable long id) {
		raffles.delete(id);
	}
}
