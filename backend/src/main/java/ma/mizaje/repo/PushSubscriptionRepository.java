package ma.mizaje.repo;

import java.util.List;
import java.util.Optional;
import ma.mizaje.domain.Customer;
import ma.mizaje.domain.PushSubscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

	Optional<PushSubscription> findByEndpoint(String endpoint);

	List<PushSubscription> findByCustomer(Customer customer);

	@Query("select count(distinct p.customer) from PushSubscription p")
	long countCustomers();
}
