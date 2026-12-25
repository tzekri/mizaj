package ma.mizaje.repo;

import java.util.List;
import java.util.Optional;
import ma.mizaje.domain.WeeklyAdPhoto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface WeeklyAdPhotoRepository extends JpaRepository<WeeklyAdPhoto, Long> {

	/** Photo sans son contenu : les listes ne chargent pas les images. */
	record Ref(long id, long adId) {
	}

	@Query("select new ma.mizaje.repo.WeeklyAdPhotoRepository$Ref(p.id, p.adId) from WeeklyAdPhoto p order by p.adId, p.position, p.id")
	List<Ref> refs();

	List<WeeklyAdPhoto> findByAdIdOrderByPositionAscIdAsc(long adId);

	Optional<WeeklyAdPhoto> findFirstByAdIdOrderByPositionAscIdAsc(long adId);
}
