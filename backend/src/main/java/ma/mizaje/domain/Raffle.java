package ma.mizaje.domain;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Tombola sur les tickets de caisse : un lot, des tickets numérotés, et les numéros tirés au sort dans l'ordre. */
@Entity
@Table(name = "raffles")
public class Raffle {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** Deux tirages en même temps (double clic, deux appareils) : le second échoue au lieu d'écraser le premier. */
	@Version
	private long version;

	@Column(nullable = false, length = 80)
	private String prize;

	@Column(nullable = false)
	private int firstTicket;

	@Column(nullable = false)
	private int lastTicket;

	@Column(nullable = false)
	private Instant createdAt;

	/** Numéros tirés, dans l'ordre : le dernier est le gagnant actuel (les précédents étaient absents, ou d'autres gagnants). */
	@ElementCollection(fetch = FetchType.EAGER)
	@CollectionTable(name = "raffle_numbers", joinColumns = @JoinColumn(name = "raffle_id"))
	@OrderColumn(name = "position")
	@Column(name = "ticket", nullable = false)
	private List<Integer> numbers = new ArrayList<>();

	protected Raffle() {
	}

	public Raffle(String prize, int firstTicket, int lastTicket, Instant createdAt) {
		this.prize = prize;
		this.firstTicket = firstTicket;
		this.lastTicket = lastTicket;
		this.createdAt = createdAt;
	}

	public Long getId() { return id; }
	public String getPrize() { return prize; }
	public int getFirstTicket() { return firstTicket; }
	public int getLastTicket() { return lastTicket; }
	public Instant getCreatedAt() { return createdAt; }
	public List<Integer> getNumbers() { return numbers; }
}
