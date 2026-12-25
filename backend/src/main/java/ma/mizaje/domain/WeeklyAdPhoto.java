package ma.mizaje.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Photo d'une pub de la semaine : une pub en a une ou plusieurs, qui défilent dans l'ordre de position. */
@Entity
@Table(name = "weekly_ad_photos")
public class WeeklyAdPhoto {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private long adId;

	@Column(nullable = false)
	private int position;

	/** Type de l'image (ex. image/jpeg). */
	@Column(nullable = false, length = 40)
	private String type;

	@Column(nullable = false, length = 3_000_000)
	private byte[] data;

	protected WeeklyAdPhoto() {
	}

	public WeeklyAdPhoto(long adId, int position, String type, byte[] data) {
		this.adId = adId;
		this.position = position;
		this.type = type;
		this.data = data;
	}

	public void setPosition(int position) { this.position = position; }

	public Long getId() { return id; }
	public long getAdId() { return adId; }
	public int getPosition() { return position; }
	public String getType() { return type; }
	public byte[] getData() { return data; }
}
