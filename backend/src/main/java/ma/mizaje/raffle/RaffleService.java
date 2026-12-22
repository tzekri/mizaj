package ma.mizaje.raffle;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.random.RandomGenerator;
import ma.mizaje.domain.Raffle;
import ma.mizaje.repo.RaffleRepository;
import ma.mizaje.web.ApiException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Tombola : le numéro gagnant est tiré par le serveur, chaque ticket ayant la même chance, puis enregistré. */
@Service
public class RaffleService {

	static final int MAX_TICKET = 9_999_999;

	public record RaffleView(long id, String prize, int firstTicket, int lastTicket, Instant createdAt, List<Integer> numbers) {
		static RaffleView of(Raffle r) {
			return new RaffleView(r.getId(), r.getPrize(), r.getFirstTicket(), r.getLastTicket(), r.getCreatedAt(), List.copyOf(r.getNumbers()));
		}
	}

	private final RaffleRepository raffles;
	private final Clock clock;
	private final RandomGenerator random;

	@Autowired
	public RaffleService(RaffleRepository raffles, Clock clock) {
		this(raffles, clock, new SecureRandom());
	}

	RaffleService(RaffleRepository raffles, Clock clock, RandomGenerator random) {
		this.raffles = raffles;
		this.clock = clock;
		this.random = random;
	}

	@Transactional(readOnly = true)
	public List<RaffleView> list() {
		return raffles.findTop50ByOrderByIdDesc().stream().map(RaffleView::of).toList();
	}

	/** Nouvelle tombola : tickets numérotés à partir de firstTicket, avec un premier tirage tout de suite. */
	@Transactional
	public RaffleView create(String prize, int tickets, int firstTicket) {
		if ((long) firstTicket + tickets - 1 > MAX_TICKET) {
			throw ApiException.badRequest("Numéros de tickets trop grands.");
		}
		Raffle r = new Raffle(prize.trim(), firstTicket, firstTicket + tickets - 1, Instant.now(clock));
		r.getNumbers().add(pick(r));
		return RaffleView.of(raffles.saveAndFlush(r));
	}

	/** Autre numéro pour la même tombola (gagnant absent, ou plusieurs lots) : jamais un numéro déjà sorti. */
	@Transactional
	public RaffleView drawAgain(long id) {
		Raffle r = raffle(id);
		r.getNumbers().add(pick(r));
		return RaffleView.of(raffles.saveAndFlush(r));
	}

	@Transactional
	public void delete(long id) {
		raffles.delete(raffle(id));
	}

	private int pick(Raffle r) {
		int left = r.getLastTicket() - r.getFirstTicket() + 1 - r.getNumbers().size();
		if (left <= 0) {
			throw ApiException.badRequest("Tous les tickets de cette tombola ont déjà été tirés.");
		}
		// Le n-ième numéro encore en jeu : chances égales, sans retirer au hasard jusqu'à en trouver un libre
		int n = random.nextInt(left);
		int number = r.getFirstTicket() + n;
		for (int drawn : r.getNumbers().stream().sorted().toList()) {
			if (drawn <= number) {
				number++;
			}
		}
		return number;
	}

	private Raffle raffle(long id) {
		return raffles.findById(id).orElseThrow(() -> ApiException.notFound("Tombola introuvable."));
	}
}
