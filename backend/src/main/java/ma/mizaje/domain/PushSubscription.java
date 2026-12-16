package ma.mizaje.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

/** Téléphone (navigateur) d'un client qui a accepté les notifications. */
@Entity
@Table(name = "push_subscriptions")
public class PushSubscription {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	private Customer customer;

	/** Adresse du service de notification du navigateur (Google, Apple, Mozilla…), unique par appareil. */
	@Column(nullable = false, unique = true, length = 1000)
	private String endpoint;

	@Column(nullable = false, length = 200)
	private String p256dh;

	@Column(nullable = false, length = 100)
	private String auth;

	@Column(nullable = false)
	private Instant createdAt;

	protected PushSubscription() {
	}

	public PushSubscription(Customer customer, String endpoint, String p256dh, String auth, Instant createdAt) {
		this.customer = customer;
		this.endpoint = endpoint;
		this.p256dh = p256dh;
		this.auth = auth;
		this.createdAt = createdAt;
	}

	public void update(Customer customer, String p256dh, String auth) {
		this.customer = customer;
		this.p256dh = p256dh;
		this.auth = auth;
	}

	public Long getId() { return id; }
	public Customer getCustomer() { return customer; }
	public String getEndpoint() { return endpoint; }
	public String getP256dh() { return p256dh; }
	public String getAuth() { return auth; }
	public Instant getCreatedAt() { return createdAt; }
}
