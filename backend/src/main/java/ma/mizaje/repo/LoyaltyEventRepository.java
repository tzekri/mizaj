package ma.mizaje.repo;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import ma.mizaje.domain.Customer;
import ma.mizaje.domain.LoyaltyEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface LoyaltyEventRepository extends JpaRepository<LoyaltyEvent, Long> {

	/** Toutes les opérations non annulées, avec leur client (tableau de bord fidélité). */
	@Query("select e from LoyaltyEvent e join fetch e.customer where e.cancelledAt is null")
	List<LoyaltyEvent> findAllActiveWithCustomer();

	/** Opérations d'une journée, annulées comprises, de la plus récente à la plus ancienne. */
	@Query("select e from LoyaltyEvent e join fetch e.customer join fetch e.staff where e.createdAt >= :from and e.createdAt < :to order by e.createdAt desc, e.id desc")
	List<LoyaltyEvent> findBetween(Instant from, Instant to);

	Optional<LoyaltyEvent> findFirstByCustomerAndCancelledAtIsNullOrderByCreatedAtDescIdDesc(Customer customer);

	/** Tampons posés depuis `from` (tous coffee shops, ou celui du barista). */
	@Query("select coalesce(sum(e.stamps), 0) from LoyaltyEvent e where e.createdAt >= :from and e.cancelledAt is null")
	long sumStampsSince(Instant from);

	@Query("select coalesce(sum(e.stamps), 0) from LoyaltyEvent e where e.createdAt >= :from and e.shop = :shop and e.cancelledAt is null")
	long sumStampsSinceInShop(Instant from, String shop);

	long countByCreatedAtGreaterThanEqualAndRewardUsedTrueAndCancelledAtIsNull(Instant from);

	/** Tampons posés sur la carte d'un client depuis `from` (limite par jour). */
	@Query("select coalesce(sum(e.stamps), 0) from LoyaltyEvent e where e.customer = :customer and e.createdAt >= :from and e.cancelledAt is null")
	long sumStampsOfCustomerSince(Customer customer, Instant from);

	long countByCreatedAtGreaterThanEqualAndShopAndRewardUsedTrueAndCancelledAtIsNull(Instant from, String shop);
}
