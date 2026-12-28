package ma.mizaje.loyalty;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import ma.mizaje.domain.Customer;
import ma.mizaje.domain.LoyaltyEvent;
import ma.mizaje.push.PushService;
import ma.mizaje.repo.CustomerRepository;
import ma.mizaje.repo.LoyaltyEventRepository;
import ma.mizaje.service.Loyalty;
import ma.mizaje.service.PhoneNumbers;
import ma.mizaje.web.ApiException;
import ma.mizaje.web.dto.LoyaltyDtos.LoyalCustomer;
import ma.mizaje.web.dto.LoyaltyDtos.LoyaltyDay;
import ma.mizaje.web.dto.LoyaltyDtos.LoyaltyKpis;
import ma.mizaje.web.dto.LoyaltyDtos.LoyaltyStats;
import ma.mizaje.web.dto.LoyaltyDtos.StampEntry;
import ma.mizaje.web.dto.LoyaltyDtos.StampLog;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Suivi de la carte de fidélité : cartes, passages, retours, meilleurs clients et clients à relancer.
 * Les volumes d'un coffee shop restent modestes : les opérations sont chargées puis agrégées en mémoire.
 */
@Service
public class LoyaltyStatsService {

	static final int MAX_DAYS = 366;
	static final int ACTIVE_DAYS = 30;
	/** Relance : au moins REMIND_MIN_STAMPS tampons (ou une boisson offerte en attente), pas revenu depuis REMIND_AFTER_DAYS jours. */
	static final int REMIND_MIN_STAMPS = 5;
	static final int REMIND_AFTER_DAYS = 14;
	static final int TOP = 10;
	static final int MAX_REMIND = 30;

	private final LoyaltyEventRepository events;
	private final CustomerRepository customers;
	private final PushService push;
	private final Clock clock;
	private final ZoneId zone;

	public LoyaltyStatsService(LoyaltyEventRepository events, CustomerRepository customers, PushService push, Clock clock,
			ZoneId appZone) {
		this.events = events;
		this.customers = customers;
		this.push = push;
		this.clock = clock;
		this.zone = appZone;
	}

	@Transactional(readOnly = true)
	public LoyaltyStats stats(LocalDate from, LocalDate to, String rawShop) {
		LocalDate today = LocalDate.now(clock.withZone(zone));
		if (to == null) {
			to = today;
		}
		if (from == null) {
			from = to.minusDays(29);
		}
		if (from.isAfter(to)) {
			throw ApiException.badRequest("La date de début doit précéder la date de fin.");
		}
		if (ChronoUnit.DAYS.between(from, to) >= MAX_DAYS) {
			throw ApiException.badRequest("Période limitée à " + MAX_DAYS + " jours.");
		}
		String shop = rawShop == null || rawShop.isBlank() ? null : rawShop.trim();
		long days = ChronoUnit.DAYS.between(from, to) + 1;
		LocalDate prevTo = from.minusDays(1);
		LocalDate prevFrom = prevTo.minusDays(days - 1);

		List<LoyaltyEvent> all = events.findAllActiveWithCustomer();
		List<LoyaltyEvent> inShop = all.stream().filter(e -> shop == null || shop.equals(e.getShop())).toList();
		// Première opération de chaque client (tous coffee shops) : date de création de sa carte
		Map<Long, Instant> firstEvent = new HashMap<>();
		all.forEach(e -> firstEvent.merge(e.getCustomer().getId(), e.getCreatedAt(), (a, b) -> a.isBefore(b) ? a : b));

		Set<Long> withPush = push.subscribedCustomerIds();
		Instant now = Instant.now(clock);
		return new LoyaltyStats(from, to, shop, Loyalty.STAMPS_FOR_REWARD, REMIND_AFTER_DAYS,
				kpis(inShop, firstEvent, from, to), kpis(inShop, firstEvent, prevFrom, prevTo),
				daily(inShop, from, to), top(inShop, all, withPush), toRemind(inShop, all, withPush, now));
	}

	/** Journal des tampons d'une journée (heure du Maroc) ; date nulle : aujourd'hui. */
	@Transactional(readOnly = true)
	public StampLog log(LocalDate date) {
		LocalDate day = date == null ? LocalDate.now(clock.withZone(zone)) : date;
		List<LoyaltyEvent> all = events.findBetween(startOf(day), startOf(day.plusDays(1)));
		List<LoyaltyEvent> valid = all.stream().filter(e -> e.getCancelledAt() == null).toList();
		return new StampLog(day, Loyalty.STAMPS_FOR_REWARD,
				valid.stream().mapToLong(LoyaltyEvent::getStamps).sum(),
				valid.stream().filter(LoyaltyEvent::isRewardUsed).count(),
				valid.stream().map(e -> e.getCustomer().getId()).distinct().count(),
				all.stream().map(LoyaltyStatsService::entry).toList());
	}

	private static StampEntry entry(LoyaltyEvent e) {
		int total = e.getStampsBefore() + e.getStamps();
		return new StampEntry(e.getId(), e.getCreatedAt(), e.getCustomer().getFirstName(), PhoneNumbers.pretty(e.getCustomer().getPhone()),
				e.getStamps(), e.isRewardUsed(), total % Loyalty.STAMPS_FOR_REWARD, total >= Loyalty.STAMPS_FOR_REWARD,
				e.getStaff().getFullName(), e.getShop(), e.getCancelledAt() != null);
	}

	/** Relance un client par notification ; renvoie le nombre de téléphones visés (0 : il ne les a pas activées). */
	@Transactional
	public int remind(long customerId) {
		Customer c = customers.findById(customerId).orElseThrow(() -> ApiException.notFound("Client introuvable."));
		String name = c.getFirstName() == null || c.getFirstName().isBlank() ? "" : " " + c.getFirstName().trim();
		PushService.Message message;
		if (c.getLoyaltyRewards() > 0) {
			message = new PushService.Message("🎁 Votre boisson offerte vous attend" + name + " !",
					"Votre carte Kidima est complète : passez nous voir, la prochaine boisson est pour nous.", "/ma-carte");
		} else {
			int left = Math.max(1, Loyalty.STAMPS_FOR_REWARD - c.getLoyaltyStamps());
			message = new PushService.Message("☕ Vous nous manquez" + name + " !",
					"Plus que " + left + " boisson" + (left > 1 ? "s" : "") + " avant votre boisson offerte chez Kidima. À très vite !",
					"/ma-carte");
		}
		return push.notify(c, message);
	}

	// --- Calculs ---

	private LoyaltyKpis kpis(List<LoyaltyEvent> evs, Map<Long, Instant> firstEvent, LocalDate from, LocalDate to) {
		Instant start = startOf(from);
		Instant end = startOf(to.plusDays(1));
		List<LoyaltyEvent> period = between(evs, start, end);
		long stamps = period.stream().mapToLong(LoyaltyEvent::getStamps).sum();
		long rewards = period.stream().filter(LoyaltyEvent::isRewardUsed).count();
		Map<Long, Set<LocalDate>> visits = visitDays(period);
		long returning = visits.values().stream().filter(d -> d.size() >= 2).count();
		Double rate = visits.isEmpty() ? null : Math.round(returning * 1000.0 / visits.size()) / 10.0;
		long newCards = visits.keySet().stream().map(firstEvent::get)
				.filter(f -> f != null && !f.isBefore(start) && f.isBefore(end)).count();
		long totalCards = evs.stream().filter(e -> e.getCreatedAt().isBefore(end)).map(e -> e.getCustomer().getId()).distinct().count();
		long active = between(evs, startOf(to.minusDays(ACTIVE_DAYS - 1)), end).stream().map(e -> e.getCustomer().getId()).distinct().count();
		return new LoyaltyKpis(stamps, rewards, newCards, visits.size(), returning, rate, totalCards, active);
	}

	private List<LoyaltyDay> daily(List<LoyaltyEvent> evs, LocalDate from, LocalDate to) {
		Map<LocalDate, long[]> byDay = new LinkedHashMap<>();
		for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
			byDay.put(d, new long[2]);
		}
		for (LoyaltyEvent e : evs) {
			long[] v = byDay.get(dateOf(e.getCreatedAt()));
			if (v != null) {
				v[0] += e.getStamps();
				v[1] += e.isRewardUsed() ? 1 : 0;
			}
		}
		return byDay.entrySet().stream().map(e -> new LoyaltyDay(e.getKey(), e.getValue()[0], e.getValue()[1])).toList();
	}

	/** Top 10 des tampons depuis le début (dans le coffee shop filtré). */
	private List<LoyalCustomer> top(List<LoyaltyEvent> inShop, List<LoyaltyEvent> all, Set<Long> withPush) {
		Map<Long, Long> stamps = inShop.stream().collect(Collectors.groupingBy(e -> e.getCustomer().getId(),
				Collectors.summingLong(LoyaltyEvent::getStamps)));
		Map<Long, List<LoyaltyEvent>> byCustomer = byCustomer(all);
		return stamps.entrySet().stream()
				.filter(e -> e.getValue() > 0)
				.sorted(Map.Entry.<Long, Long>comparingByValue().reversed())
				.limit(TOP)
				.map(e -> customer(byCustomer.get(e.getKey()), e.getValue(), withPush))
				.toList();
	}

	/** Bien avancés sur leur carte (ou boisson offerte en attente) mais pas revenus depuis REMIND_AFTER_DAYS jours. */
	private List<LoyalCustomer> toRemind(List<LoyaltyEvent> inShop, List<LoyaltyEvent> all, Set<Long> withPush, Instant now) {
		Set<Long> ofShop = new HashSet<>();
		inShop.forEach(e -> ofShop.add(e.getCustomer().getId()));
		Instant limit = startOf(dateOf(now).minusDays(REMIND_AFTER_DAYS));
		return byCustomer(all).entrySet().stream()
				.filter(e -> ofShop.contains(e.getKey()))
				.map(e -> customer(e.getValue(), e.getValue().stream().mapToLong(LoyaltyEvent::getStamps).sum(), withPush))
				.filter(c -> c.stamps() >= REMIND_MIN_STAMPS || c.rewards() > 0)
				.filter(c -> c.lastVisit().isBefore(limit))
				.sorted(Comparator.comparingInt(LoyalCustomer::rewards).reversed()
						.thenComparing(Comparator.comparingInt(LoyalCustomer::stamps).reversed())
						.thenComparing(LoyalCustomer::lastVisit))
				.limit(MAX_REMIND)
				.toList();
	}

	private LoyalCustomer customer(List<LoyaltyEvent> evs, long totalStamps, Set<Long> withPush) {
		Customer c = evs.get(0).getCustomer();
		Instant last = evs.stream().map(LoyaltyEvent::getCreatedAt).max(Comparator.naturalOrder()).orElseThrow();
		long visits = evs.stream().map(e -> dateOf(e.getCreatedAt())).distinct().count();
		return new LoyalCustomer(c.getId(), c.getFirstName(), PhoneNumbers.pretty(c.getPhone()), totalStamps, visits,
				c.getLoyaltyStamps(), c.getLoyaltyRewards(), last, withPush.contains(c.getId()));
	}

	// --- Outils ---

	private static Map<Long, List<LoyaltyEvent>> byCustomer(List<LoyaltyEvent> evs) {
		return evs.stream().collect(Collectors.groupingBy(e -> e.getCustomer().getId()));
	}

	private Map<Long, Set<LocalDate>> visitDays(List<LoyaltyEvent> evs) {
		Map<Long, Set<LocalDate>> out = new HashMap<>();
		evs.forEach(e -> out.computeIfAbsent(e.getCustomer().getId(), k -> new HashSet<>()).add(dateOf(e.getCreatedAt())));
		return out;
	}

	private static List<LoyaltyEvent> between(List<LoyaltyEvent> evs, Instant start, Instant end) {
		return evs.stream().filter(e -> !e.getCreatedAt().isBefore(start) && e.getCreatedAt().isBefore(end)).toList();
	}

	private Instant startOf(LocalDate d) {
		return d.atStartOfDay(zone).toInstant();
	}

	private LocalDate dateOf(Instant i) {
		return i.atZone(zone).toLocalDate();
	}
}
