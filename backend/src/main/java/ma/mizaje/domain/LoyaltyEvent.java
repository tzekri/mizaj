package ma.mizaje.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Une opération sur la carte de fidélité au comptoir : des tampons ajoutés (boissons achetées)
 * ou une boisson offerte servie. Garde l'état d'avant pour pouvoir annuler une erreur.
 */
@Entity
@Table(name = "loyalty_events", indexes = {
		@Index(columnList = "customer_id, createdAt"),
		@Index(columnList = "createdAt")})
public class LoyaltyEvent {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	private Customer customer;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	private StaffUser staff;

	@Column(length = 60)
	private String shop;

	@Column(nullable = false)
	private Instant createdAt;

	/** Tampons ajoutés (0 quand une boisson offerte est servie). */
	@Column(nullable = false)
	private int stamps;

	/** true : une boisson offerte a été servie. */
	@Column(nullable = false)
	private boolean rewardUsed;

	/** État de la carte avant l'opération (pour l'annulation). */
	@Column(nullable = false)
	private int stampsBefore;

	@Column(nullable = false)
	private int rewardsBefore;

	private Instant cancelledAt;

	protected LoyaltyEvent() {
	}

	public LoyaltyEvent(Customer customer, StaffUser staff, Instant createdAt, int stamps, boolean rewardUsed) {
		this.customer = customer;
		this.staff = staff;
		this.shop = staff.getShop();
		this.createdAt = createdAt;
		this.stamps = stamps;
		this.rewardUsed = rewardUsed;
		this.stampsBefore = customer.getLoyaltyStamps();
		this.rewardsBefore = customer.getLoyaltyRewards();
	}

	public void cancel(Instant now) {
		this.cancelledAt = now;
	}

	public Long getId() { return id; }
	public Customer getCustomer() { return customer; }
	public StaffUser getStaff() { return staff; }
	public String getShop() { return shop; }
	public Instant getCreatedAt() { return createdAt; }
	public int getStamps() { return stamps; }
	public boolean isRewardUsed() { return rewardUsed; }
	public int getStampsBefore() { return stampsBefore; }
	public int getRewardsBefore() { return rewardsBefore; }
	public Instant getCancelledAt() { return cancelledAt; }
}
