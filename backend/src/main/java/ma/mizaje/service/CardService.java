package ma.mizaje.service;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import ma.mizaje.domain.Customer;
import ma.mizaje.domain.OtpChallenge;
import ma.mizaje.domain.Plan;
import ma.mizaje.domain.Subscription;
import ma.mizaje.domain.SubscriptionStatus;
import ma.mizaje.repo.CustomerRepository;
import ma.mizaje.repo.RedemptionRepository;
import ma.mizaje.repo.SubscriptionRepository;
import ma.mizaje.web.ApiException;
import ma.mizaje.web.dto.Dtos.CardView;
import ma.mizaje.web.dto.Dtos.HistoryEntry;
import ma.mizaje.web.dto.Dtos.LoyaltyView;
import ma.mizaje.web.dto.Dtos.PlanView;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Compte client et carte d'abonnement (côté client). */
@Service
public class CardService {

	private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
	private static final int TOKEN_LENGTH = 24;

	private final CustomerRepository customers;
	private final SubscriptionRepository subscriptions;
	private final RedemptionRepository redemptions;
	private final PlanService plans;
	private final Clock clock;
	private final ZoneId zone;
	private final SecureRandom random = new SecureRandom();

	public CardService(CustomerRepository customers, SubscriptionRepository subscriptions,
			RedemptionRepository redemptions, PlanService plans, Clock clock, ZoneId appZone) {
		this.customers = customers;
		this.subscriptions = subscriptions;
		this.redemptions = redemptions;
		this.plans = plans;
		this.clock = clock;
		this.zone = appZone;
	}

	/** Après validation du code : retrouve le compte du numéro, ou le crée, et enregistre la formule choisie. */
	@Transactional
	public Customer findOrCreate(OtpChallenge validated) {
		Customer customer = customers.findByPhone(validated.getPhone())
				.orElseGet(() -> customers.save(new Customer(validated.getPhone(), validated.getFirstName(), newToken(),
						Instant.now(clock))));
		if (validated.getFirstName() != null && customer.getFirstName() == null) {
			customer.setFirstName(validated.getFirstName());
		}
		if (validated.getPlanCode() != null) {
			try {
				customer.setPreferredPlan(plans.activeByCode(validated.getPlanCode()));
			} catch (ApiException e) {
				// Formule désactivée entre l'envoi et la validation du code : on garde la précédente.
			}
		}
		return customer;
	}

	/**
	 * Inscription directe, sans code : uniquement pour un numéro inconnu.
	 * Un numéro qui a déjà une carte ne s'ouvre pas ici (sinon n'importe qui pourrait prendre la carte d'un autre) :
	 * le client la récupère avec un code donné en caisse.
	 */
	@Transactional
	public Customer signup(String rawPhone, String firstName, String planCode) {
		String phone = PhoneNumbers.normalize(rawPhone);
		Plan plan = plans.activeByCode(planCode);
		if (customers.findByPhone(phone).isPresent()) {
			throw ApiException.conflict("EXISTS", "Ce numéro a déjà une carte Kidima. Pour l'ouvrir sur ce téléphone, "
					+ "demandez votre code de récupération au barista, puis saisissez-le ci-dessous.");
		}
		Customer customer = customers.save(new Customer(phone, firstName == null || firstName.isBlank() ? null : firstName.trim(),
				newToken(), Instant.now(clock)));
		customer.setPreferredPlan(plan);
		return customer;
	}

	/**
	 * Carte créée par le barista au comptoir (fidélité) : le numéro est donné de vive voix par le client présent.
	 * Un numéro déjà inscrit ouvre simplement sa carte. Le client l'ouvre ensuite sur son téléphone avec un code de récupération.
	 */
	@Transactional
	public Customer findOrCreateAtCounter(String rawPhone, String firstName) {
		String phone = PhoneNumbers.normalize(rawPhone);
		Customer customer = customers.findByPhone(phone)
				.orElseGet(() -> customers.save(new Customer(phone, firstName == null || firstName.isBlank() ? null : firstName.trim(),
						newToken(), Instant.now(clock))));
		if (customer.getFirstName() == null && firstName != null && !firstName.isBlank()) {
			customer.setFirstName(firstName.trim());
		}
		return customer;
	}

	@Transactional(readOnly = true)
	public CardView card(long customerId) {
		return view(load(customerId));
	}

	@Transactional
	public CardView updateProfile(long customerId, String firstName, String planCode) {
		Customer customer = load(customerId);
		if (firstName != null) {
			customer.setFirstName(firstName.isBlank() ? null : firstName.trim());
		}
		Plan plan = plans.activeByCode(planCode);
		if (plan != null) {
			customer.setPreferredPlan(plan);
		}
		return view(customer);
	}

	/** Nouveau QR code si l'ancien a été partagé (capture d'écran…) : l'ancien ne fonctionne plus. */
	@Transactional
	public CardView rotateQr(long customerId) {
		Customer customer = load(customerId);
		customer.setQrToken(newToken());
		return view(customer);
	}

	CardView view(Customer customer) {
		Subscription current = subscriptions.findFirstByCustomerOrderByActivatedAtDesc(customer).orElse(null);
		Instant now = Instant.now(clock);
		var history = redemptions.findTop10BySubscriptionCustomerAndCancelledAtIsNullOrderByRedeemedAtDesc(customer).stream()
				.map(r -> new HistoryEntry(r.getRedeemedAt(), r.getShop()))
				.toList();
		Plan plan = plans.displayed(current, customer);
		return new CardView(
				customer.getFirstName(),
				PhoneNumbers.pretty(customer.getPhone()),
				customer.getQrToken(),
				current == null ? SubscriptionStatus.NONE : current.statusAt(now),
				current == null ? 0 : current.getDrinksLeft(),
				current == null ? plan.getDrinks() : current.getDrinksTotal(),
				current == null ? null : current.getActivatedAt(),
				current == null ? null : current.getExpiresAt(),
				PlanView.of(plan),
				history,
				current == null ? 0 : (int) redemptions.countBySubscriptionAndRedeemedAtGreaterThanEqualAndCancelledAtIsNull(current,
						LocalDate.now(clock.withZone(zone)).atStartOfDay(zone).toInstant()),
				plans.maxPerDay(),
				new LoyaltyView(customer.getLoyaltyStamps(), Loyalty.STAMPS_FOR_REWARD, customer.getLoyaltyRewards(), null, null, 0,
						Loyalty.MAX_STAMPS_PER_DAY));
	}

	private Customer load(long customerId) {
		return customers.findById(customerId).orElseThrow(() -> ApiException.unauthorized("Compte introuvable, reconnectez-vous."));
	}

	private String newToken() {
		String token;
		do {
			StringBuilder sb = new StringBuilder(TOKEN_LENGTH);
			for (int i = 0; i < TOKEN_LENGTH; i++) {
				sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
			}
			token = sb.toString();
		} while (customers.existsByQrToken(token));
		return token;
	}
}
