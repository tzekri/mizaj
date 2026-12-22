package ma.mizaje.raffle;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.util.HashSet;
import java.util.Optional;
import java.util.Random;
import java.util.stream.IntStream;
import java.util.stream.Collectors;
import ma.mizaje.domain.Raffle;
import ma.mizaje.repo.RaffleRepository;
import ma.mizaje.web.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class RaffleServiceTest {

	private Raffle saved;

	private RaffleService service(long seed) {
		RaffleRepository repo = mock(RaffleRepository.class);
		when(repo.saveAndFlush(any())).thenAnswer(i -> {
			saved = i.getArgument(0);
			ReflectionTestUtils.setField(saved, "id", 1L);
			return saved;
		});
		when(repo.findById(1L)).thenAnswer(i -> Optional.of(saved));
		return new RaffleService(repo, Clock.systemUTC(), new Random(seed));
	}

	@Test
	void everyTicketComesOutExactlyOnce() {
		RaffleService s = service(1);
		var r = s.create("Un café", 100, 1);
		for (int i = 1; i < 100; i++) {
			r = s.drawAgain(1L);
		}
		assertEquals(IntStream.rangeClosed(1, 100).boxed().collect(Collectors.toSet()), new HashSet<>(r.numbers()));
		assertThrows(ApiException.class, () -> s.drawAgain(1L));
	}

	@Test
	void ticketsMayStartAtAnotherNumberAndAllHaveTheSameChance() {
		RaffleService s = service(42);
		int[] hits = new int[10];
		for (int i = 0; i < 20_000; i++) {
			var r = s.create("Un café", 10, 501);
			assertEquals(510, r.lastTicket());
			hits[r.numbers().get(0) - 501]++;
		}
		for (int h : hits) {
			assertTrue(h > 1_800 && h < 2_200, "tirage déséquilibré : " + h);
		}
	}
}
