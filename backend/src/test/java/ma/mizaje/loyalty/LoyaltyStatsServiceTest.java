package ma.mizaje.loyalty;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import ma.mizaje.domain.Customer;
import ma.mizaje.domain.LoyaltyEvent;
import ma.mizaje.domain.StaffRole;
import ma.mizaje.domain.StaffUser;
import ma.mizaje.push.PushService;
import ma.mizaje.repo.CustomerRepository;
import ma.mizaje.repo.LoyaltyEventRepository;
import ma.mizaje.service.Loyalty;
import ma.mizaje.web.dto.LoyaltyDtos.LoyaltyStats;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class LoyaltyStatsServiceTest {

	private static final ZoneId ZONE = ZoneId.of("Africa/Casablanca");
	private static final Instant NOW = Instant.parse("2026-11-25T12:00:00Z");
	private static final LocalDate TODAY = LocalDate.of(2026, 11, 25);
	private static final StaffUser OULFA = new StaffUser("B", "b@k.ma", "x", StaffRole.BARISTA, "Oulfa");

	private final List<LoyaltyEvent> events = new ArrayList<>();
	private long nextId = 1;

	private Customer customer(String name, int stamps, int rewards) {
		Customer c = new Customer("+2126000000" + nextId, name, "qr" + nextId, NOW.minus(100, ChronoUnit.DAYS));
		ReflectionTestUtils.setField(c, "id", nextId++);
		c.setLoyaltyStamps(stamps);
		c.setLoyaltyRewards(rewards);
		return c;
	}

	private void stamp(Customer c, int daysAgo, int stamps) {
		events.add(new LoyaltyEvent(c, OULFA, NOW.minus(daysAgo, ChronoUnit.DAYS), stamps, false));
	}

	private LoyaltyStatsService service(PushService push, CustomerRepository customers) {
		LoyaltyEventRepository repo = mock(LoyaltyEventRepository.class);
		when(repo.findAllActiveWithCustomer()).thenReturn(events);
		return new LoyaltyStatsService(repo, customers, push, Clock.fixed(NOW, ZONE), ZONE);
	}

	@Test
	void dailyLogListsEveryOperationButDoesNotCountCancelledOnes() {
		Customer sara = customer("Sara", Loyalty.STAMPS_FOR_REWARD - 1, 0);
		LoyaltyEvent completing = new LoyaltyEvent(sara, OULFA, NOW, 2, false);
		LoyaltyEvent mistake = new LoyaltyEvent(customer("Omar", 3, 0), OULFA, NOW.minusSeconds(60), 5, false);
		mistake.cancel(NOW);
		LoyaltyEvent reward = new LoyaltyEvent(customer("Nadia", 4, 1), OULFA, NOW.minusSeconds(90), 0, true);
		long id = 1;
		for (LoyaltyEvent e : List.of(completing, mistake, reward)) {
			ReflectionTestUtils.setField(e, "id", id++);
		}
		LoyaltyEventRepository repo = mock(LoyaltyEventRepository.class);
		when(repo.findBetween(TODAY.atStartOfDay(ZONE).toInstant(), TODAY.plusDays(1).atStartOfDay(ZONE).toInstant()))
				.thenReturn(List.of(completing, mistake, reward));
		var log = new LoyaltyStatsService(repo, mock(CustomerRepository.class), mock(PushService.class), Clock.fixed(NOW, ZONE), ZONE).log(null);

		assertEquals(TODAY, log.date());
		assertEquals(2, log.stamps());
		assertEquals(1, log.rewards());
		assertEquals(2, log.customers());
		assertEquals(3, log.entries().size());
		assertTrue(log.entries().get(0).completed());
		assertEquals(1, log.entries().get(0).cardAfter());
		assertTrue(log.entries().get(1).cancelled());
		assertEquals(4, log.entries().get(2).cardAfter());
	}

	@Test
	void countsCardsVisitsReturnsAndCustomersToRemind() {
		Customer regular = customer("Sara", 3, 0);
		stamp(regular, 60, 2); // carte créée avant la période
		stamp(regular, 10, 1);
		stamp(regular, 3, 2);
		Customer newcomer = customer("Yassine", 1, 0);
		stamp(newcomer, 2, 1);
		Customer gone = customer("Omar", 7, 0);
		stamp(gone, 40, 2);
		stamp(gone, 20, 2);
		events.add(new LoyaltyEvent(customer("Nadia", 0, 1), OULFA, NOW.minus(25, ChronoUnit.DAYS), 0, true));

		PushService push = mock(PushService.class);
		when(push.subscribedCustomerIds()).thenReturn(Set.of(gone.getId()));
		LoyaltyStats s = service(push, mock(CustomerRepository.class)).stats(TODAY.minusDays(29), TODAY, null);

		assertEquals(6, s.kpis().stamps()); // le passage d'Omar il y a 40 jours est hors période
		assertEquals(1, s.kpis().rewards());
		assertEquals(4, s.kpis().customers());
		assertEquals(1, s.kpis().returning()); // Sara, venue 2 jours différents
		assertEquals(25.0, s.kpis().returnRate());
		assertEquals(2, s.kpis().newCards()); // Yassine et Nadia : première opération dans la période
		assertEquals(4, s.kpis().totalCards());
		assertEquals(List.of("Sara", "Omar", "Yassine"), s.top().stream().map(c -> c.firstName()).toList());
		assertEquals(2, s.top().get(0).visits() - 1); // Sara : 3 jours de passage
		assertEquals(List.of("Nadia", "Omar"), s.toRemind().stream().map(c -> c.firstName()).toList());
		assertTrue(s.toRemind().get(1).push());
	}

	@Test
	void remindTellsHowManyDrinksAreLeft() {
		Customer c = customer("Omar", 7, 0);
		CustomerRepository customers = mock(CustomerRepository.class);
		when(customers.findById(c.getId())).thenReturn(Optional.of(c));
		PushService push = mock(PushService.class);
		when(push.notify(any(), any())).thenAnswer(inv -> {
			PushService.Message m = inv.getArgument(1);
			assertTrue(m.body().contains("Plus que 2 boissons"), m.body());
			return 1;
		});
		assertEquals(1, service(push, customers).remind(c.getId()));
	}
}
