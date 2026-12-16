package ma.mizaje.push;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Signature;
import java.security.interfaces.ECPublicKey;
import org.junit.jupiter.api.Test;

class WebPushCryptoTest {

	/** Exemple de la RFC 8291 (section 5) : même message chiffré, octet pour octet. */
	@Test
	void encryptsLikeTheRfcExample() throws Exception {
		byte[] plaintext = WebPushCrypto.unb64("V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24");
		byte[] asPublic = WebPushCrypto.unb64("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
		KeyPair as = new KeyPair(WebPushCrypto.publicFromRaw(asPublic),
				WebPushCrypto.privateFromRaw(WebPushCrypto.unb64("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw")));
		byte[] uaPublic = WebPushCrypto.unb64("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4");
		byte[] body = WebPushCrypto.encrypt(plaintext, uaPublic, WebPushCrypto.unb64("BTBZMqHH6r4Tts7J_aSIgg"), as,
				WebPushCrypto.unb64("DGv6ra1nlYgDCS1FRnbzlw"));
		assertEquals("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_"
				+ "yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN", WebPushCrypto.b64(body));
	}

	@Test
	void vapidTokenIsSignedWithTheServerKey() throws Exception {
		KeyPair kp = WebPushCrypto.newKeyPair();
		byte[] raw = WebPushCrypto.rawPublic((ECPublicKey) kp.getPublic());
		String header = WebPushCrypto.vapidAuthorization("https://fcm.googleapis.com/fcm/send/abc", "mailto:contact@kidima.ma",
				kp.getPrivate(), raw, 1_900_000_000L);
		assertTrue(header.startsWith("vapid t="));
		assertTrue(header.endsWith(", k=" + WebPushCrypto.b64(raw)));
		String jwt = header.substring("vapid t=".length(), header.indexOf(','));
		String[] parts = jwt.split("\\.");
		String claims = new String(WebPushCrypto.unb64(parts[1]), StandardCharsets.UTF_8);
		assertTrue(claims.contains("\"aud\":\"https://fcm.googleapis.com\""), claims);
		Signature sig = Signature.getInstance("SHA256withECDSAinP1363Format");
		sig.initVerify(WebPushCrypto.publicFromRaw(raw));
		sig.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
		assertTrue(sig.verify(WebPushCrypto.unb64(parts[2])));
	}
}
