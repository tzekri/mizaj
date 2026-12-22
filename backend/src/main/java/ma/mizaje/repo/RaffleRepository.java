package ma.mizaje.repo;

import java.util.List;
import ma.mizaje.domain.Raffle;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RaffleRepository extends JpaRepository<Raffle, Long> {

	List<Raffle> findTop50ByOrderByIdDesc();
}
