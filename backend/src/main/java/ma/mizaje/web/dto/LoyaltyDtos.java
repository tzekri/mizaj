package ma.mizaje.web.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Tableau de bord de la carte de fidélité : réponses JSON. */
public final class LoyaltyDtos {

	private LoyaltyDtos() {
	}

	/**
	 * goal : tampons pour une boisson offerte. kpis / previous : la période et la période précédente de même durée.
	 * daily : tampons et boissons offertes par jour. top : meilleurs clients (tampons depuis le début).
	 * toRemind : clients bien avancés sur leur carte, mais pas revenus depuis un moment.
	 */
	public record LoyaltyStats(LocalDate from, LocalDate to, String shop, int goal, int remindAfterDays, LoyaltyKpis kpis,
			LoyaltyKpis previous, List<LoyaltyDay> daily, List<LoyalCustomer> top, List<LoyalCustomer> toRemind) {
	}

	/**
	 * stamps : tampons posés. rewards : boissons offertes servies. newCards : clients à leur premier tampon.
	 * customers : clients venus (au moins une opération). returning : venus au moins 2 jours différents.
	 * returnRate : returning / customers en % (null sans client). totalCards : cartes ayant au moins un tampon à la fin
	 * de la période. activeCards : cartes utilisées dans les 30 jours qui finissent la période.
	 */
	public record LoyaltyKpis(long stamps, long rewards, long newCards, long customers, long returning, Double returnRate,
			long totalCards, long activeCards) {
	}

	/** Journal d'une journée. Les totaux ne comptent pas les opérations annulées, qui restent visibles dans entries. */
	public record StampLog(LocalDate date, int goal, long stamps, long rewards, long customers, List<StampEntry> entries) {
	}

	/**
	 * Une opération au comptoir : stamps tampons ajoutés, ou boisson offerte servie (reward).
	 * cardAfter : tampons sur la carte juste après ; completed : ces tampons ont complété la carte.
	 */
	public record StampEntry(long id, Instant at, String firstName, String phone, int stamps, boolean reward, int cardAfter,
			boolean completed, String staff, String shop, boolean cancelled) {
	}

	public record LoyaltyDay(LocalDate date, long stamps, long rewards) {
	}

	/**
	 * totalStamps : tampons depuis le début ; stamps / rewards : état actuel de la carte ; visits : jours de passage
	 * depuis le début ; push : reçoit les notifications.
	 */
	public record LoyalCustomer(long customerId, String firstName, String phone, long totalStamps, long visits, int stamps,
			int rewards, Instant lastVisit, boolean push) {
	}
}
