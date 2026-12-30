package ma.mizaje.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Optional;
import ma.mizaje.domain.Customer;
import ma.mizaje.domain.LoyaltyEvent;
import ma.mizaje.domain.Plan;
import ma.mizaje.domain.StaffUser;
import ma.mizaje.repo.CustomerRepository;
import ma.mizaje.repo.LoyaltyEventRepository;
import ma.mizaje.repo.RedemptionRepository;
import ma.mizaje.repo.StaffUserRepository;
import ma.mizaje.repo.SubscriptionRepository;
import ma.mizaje.web.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class CounterLoyaltyTest {

	private static final Instant NOW = Instant.parse("2026-12-15T10:00:00Z");
	private Customer customer;
	private LoyaltyEventRepository events;
	private CounterService counter;
	private PlanService plans;
	private LoyaltyEvent last;

	@BeforeEach
	void setUp() {
		customer = new Customer("+212612345678", "Sara", "TOKEN", NOW.minusSeconds(86_400));
		ReflectionTestUtils.setField(customer, "id", 1L);
		CustomerRepository customers = mock(CustomerRepository.class);
		when(customers.findById(1L)).thenReturn(Optional.of(customer));
		StaffUser staff = mock(StaffUser.class);
		when(staff.isActive()).thenReturn(true);
		when(staff.getShop()).thenReturn("Farah Salam");
		StaffUserRepository staffUsers = mock(StaffUserRepository.class);
		when(staffUsers.findById(7L)).thenReturn(Optional.of(staff));
		events = mock(LoyaltyEventRepository.class);
		// Le dépôt garde la dernière opération enregistrée, avec un identifiant, comme la base
		when(events.save(any(LoyaltyEvent.class))).thenAnswer(i -> {
			last = i.getArgument(0);
			ReflectionTestUtils.setField(last, "id", 100L);
			return last;
		});
		when(events.findFirstByCustomerAndCancelledAtIsNullOrderByCreatedAtDescIdDesc(customer))
				.thenAnswer(i -> Optional.ofNullable(last).filter(e -> e.getCancelledAt() == null));
		when(events.findById(100L)).thenAnswer(i -> Optional.ofNullable(last));
		plans = mock(PlanService.class);
		Plan plan = new Plan("espresso", "Espresso", "", 120, 20, 30, "espresso", "espressos", 1);
		when(plans.displayed(any(), any())).thenReturn(plan);
		when(plans.proposed(any())).thenReturn(plan);
		when(plans.maxStampsPerDay()).thenReturn(2);
		Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);
		counter = new CounterService(customers, mock(SubscriptionRepository.class), mock(RedemptionRepository.class), staffUsers,
				plans, events, mock(CardService.class), mock(ma.mizaje.push.PushService.class), clock, ZoneId.of("Africa/Casablanca"));
	}

	@Test
	void theTenthDrinkIsFreeAfterNineStamps() {
		customer.setLoyaltyStamps(8);
		var card = counter.stamp(1L, 7L, 2, false);
		// 8 + 2 = 10 : une carte complète (9) → 1 boisson offerte, 1 tampon sur la carte suivante
		assertEquals(1, card.loyalty().stamps());
		assertEquals(1, card.loyalty().rewards());
		assertEquals(Loyalty.STAMPS_FOR_REWARD, card.loyalty().goal());
		assertNotNull(card.loyalty().undoableEventId());

		var served = counter.useReward(1L, 7L);
		assertEquals(0, served.loyalty().rewards());
		var none = assertThrows(ApiException.class, () -> counter.useReward(1L, 7L));
		assertEquals("NO_REWARD", none.getCode());
	}

	@Test
	void renamingKeepsTheCardAndItsStamps() {
		customer.setLoyaltyStamps(6);
		var card = counter.rename(1L, "  Sarah ");
		assertEquals("Sarah", card.firstName());
		assertEquals(6, card.loyalty().stamps());
		assertEquals("TOKEN", customer.getQrToken());
		assertThrows(ApiException.class, () -> counter.rename(2L, "Inconnu"));
	}

	@Test
	void aSecondStampWithinTwoMinutesAsksForConfirmation() {
		counter.stamp(1L, 7L, 1, false);
		var recent = assertThrows(ApiException.class, () -> counter.stamp(1L, 7L, 1, false));
		assertEquals("RECENT", recent.getCode());
		assertEquals(2, counter.stamp(1L, 7L, 1, true).loyalty().stamps());
	}

	@Test
	void atMostTwoStampsPerDayEvenWhenConfirmed() {
		when(events.sumStampsOfCustomerSince(any(), any())).thenReturn(1L);
		assertEquals("DAILY_LIMIT", assertThrows(ApiException.class, () -> counter.stamp(1L, 7L, 2, true)).getCode());
		when(events.sumStampsOfCustomerSince(any(), any())).thenReturn(2L);
		assertEquals("DAILY_LIMIT", assertThrows(ApiException.class, () -> counter.stamp(1L, 7L, 1, true)).getCode());
		assertEquals(0, customer.getLoyaltyStamps());
	}

	@Test
	void theDailyLimitIsSetByTheAdminAndZeroMeansNoLimit() {
		when(events.sumStampsOfCustomerSince(any(), any())).thenReturn(2L);
		when(plans.maxStampsPerDay()).thenReturn(3);
		assertEquals(1, counter.stamp(1L, 7L, 1, true).loyalty().stamps());
		when(plans.maxStampsPerDay()).thenReturn(0);
		assertEquals(6, counter.stamp(1L, 7L, 5, true).loyalty().stamps());
	}

	@Test
	void undoRestoresTheCardAsItWas() {
		customer.setLoyaltyStamps(8);
		counter.stamp(1L, 7L, 2, false);
		assertEquals(1, customer.getLoyaltyRewards());
		var card = counter.undoLoyalty(100L);
		assertEquals(8, card.loyalty().stamps());
		assertEquals(0, card.loyalty().rewards());
		assertEquals("ALREADY_CANCELLED", assertThrows(ApiException.class, () -> counter.undoLoyalty(100L)).getCode());
	}
}
