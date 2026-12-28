import React, { useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, MONO_FONT, SERIF_FONT } from '../theme';

const HIT_SLOP = { top: 8, bottom: 8, left: 6, right: 6 };

type FaqCategory = 'all' | 'explore' | 'almanac' | 'birth' | 'discover' | 'pro';

interface FaqItem {
  id: string;
  cat: Exclude<FaqCategory, 'all'>;
  q: string;
  a: string;
}

const CATEGORIES: Array<{ id: FaqCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'explore', label: '✦ Dial' },
  { id: 'almanac', label: '📖 Almanac' },
  { id: 'birth', label: '☽ Birth Sky' },
  { id: 'discover', label: '⚡ Discover' },
  { id: 'pro', label: '🔒 Pro & Privacy' },
];

const FAQ_ITEMS: FaqItem[] = [
  // EXPLORE / DIAL
  {
    id: 'dial-spin',
    cat: 'explore',
    q: 'How do I spin the Astrolabe Dial and jump to any year?',
    a: 'Drag the circular dial smoothly with your finger (or scroll on Web) to move day by day. Use the bottom Year box or 1 AD – 2500 AD slider to jump instantly to any century, and tap Today to return to the current moment.',
  },
  {
    id: 'dial-shapes',
    cat: 'explore',
    q: 'What do the colored icons on the dial mean?',
    a: 'Orange rings are Solar Eclipses, crimson circles are Lunar Eclipses, blue diamonds are Solstices & Equinoxes, silver moons are Moon Phases, warm parchment diamonds are World History events, and emerald stars are your pinned Personal Milestones. Tap any icon on the dial to inspect it, or tap the legend bar to show/hide categories.',
  },
  {
    id: 'dial-saros',
    cat: 'explore',
    q: 'What are Warp Mode and "Same Eclipse (±18y)"?',
    a: 'Tap ▶ Warp to animate smoothly through time at 1×, 10×, or 100× speed. When inspecting any eclipse, "Same Eclipse (±18y)" jumps one Saros Cycle (18 years, 11 days, 8 hours) forward or backward to the nearly identical twin eclipse.',
  },
  {
    id: 'dial-watch',
    cat: 'explore',
    q: 'What is Full-Screen Watch Mode?',
    a: 'In Settings, tap Full-Screen Watch Mode to hide all buttons and enjoy Millennia as a Swiss-horology astronomical clock with live hour, minute, and second hands. Tap the bottom pill anytime to exit.',
  },
  {
    id: 'dial-calendar',
    cat: 'explore',
    q: 'Historical vs. Modern Calendar System — which should I choose?',
    a: 'Keep Historical (Recommended) selected. It applies each country’s real historical Julian-to-Gregorian calendar reform (such as 1582 in Italy/Global, 1752 in UK/USA/India, and 1918 in Russia) so dates match history books.',
  },

  // ALMANAC
  {
    id: 'alm-country-tradition',
    cat: 'almanac',
    q: 'How do Country, City, Tradition, and Language work together?',
    a: 'Your Country & City control exact local Sunrise, Sunset, Moonrise, Rahu Kaal, and timezone. Your Tradition (🕉 Vedic Panchang, ✦ Western, 🏮 Chinese, ☪ Islamic, ⛩ Japanese, ✡ Hebrew, 🪷 Thai) controls which calendar system is shown. For example, you can live in New York or London and select Indian Vedic Panchang in Tamil or Hindi — all timings stay 100% accurate to your local city.',
  },
  {
    id: 'alm-city',
    cat: 'almanac',
    q: 'My small town isn’t listed in the 799 offline cities — what should I pick?',
    a: 'Select the nearest major city in your country and time zone. Sunrise, Sunset, and Muhurta timings will match within 1–3 minutes, while Tithi, Nakshatra, Yoga, Karana, and planetary positions are identical across the entire time zone.',
  },
  {
    id: 'alm-panchang',
    cat: 'almanac',
    q: 'What are Pada (P1–P4), Rahu Kaal, Abhijit Muhurat & Grahan Sutak?',
    a: 'Each of the 27 Nakshatras is divided into 4 equal quarters called Padas (1–4). Brahma Muhurat and Abhijit Muhurat are traditionally auspicious windows, while Rahu Kaal, Yamaganda, and Gulika Kaal are caution periods calculated from your city’s exact Sunrise and Sunset. On eclipse days, Grahan Sutak timing is shown automatically.',
  },
  {
    id: 'alm-upcoming',
    cat: 'almanac',
    q: 'How do Upcoming, Auspicious Only & Peyarchi work?',
    a: 'Open the ✦ Upcoming tab in Almanac to see the Next 45 Days (Free) or Full Year (Pro) of sacred days. Tap ✨ Auspicious Only to filter strictly to auspicious observances (Ekadashi, Purnima, Sankranti, Pushya Yoga). On Saturn (Sani), Jupiter (Guru), and Rahu–Ketu Peyarchi cards, tap 12 Rashis to inspect every Rashi’s House and Gochar phase, or tap Jump → to inspect that exact day.',
  },

  // BIRTH SKY
  {
    id: 'birth-time',
    cat: 'birth',
    q: 'Why does Birth Time matter for my Nakshatra or Rashi?',
    a: 'The Moon moves ~13.2° per day and changes Nakshatra roughly every 24 hours. If you leave Birth Time blank, Millennia defaults to 12:00 PM local time. If you were born early morning or late night near a Nakshatra change, entering your local birth time (24-hr like 22:15 or 12-hr like 10:15 PM) ensures your exact Nakshatra and Pada.',
  },
  {
    id: 'birth-kundli',
    cat: 'birth',
    q: 'How do I read the South vs. North Indian Chandra Kundli?',
    a: 'Both charts show the exact same planetary positions using Lahiri Sidereal zodiac. In the South Indian chart, zodiac signs stay in fixed boxes and the gold box marks your Birth Moon Sign (Chandra Rashi). In the North Indian diamond chart, the top diamond is always your Birth Moon Sign and numbers 1–12 represent Aries through Pisces. An asterisk (*) marks a Retrograde planet.',
  },
  {
    id: 'birth-skytwin',
    cat: 'birth',
    q: 'What is a "Sky Twin" and what is Moon Soulmate Match?',
    a: 'Your Sky Twin is a landmark historical event that happened under the exact same Moon phase as the day you were born — tap Visit Sky Twin to spin the dial there. Moon Match compares two birthdays to see how closely your two birth Moons interlock into a Full Moon.',
  },
  {
    id: 'birth-timeline',
    cat: 'birth',
    q: 'How does My Personal Timeline work?',
    a: 'Open Birth → ✨ My Timeline to pin birthdays, anniversaries, or future dates. They glow as emerald stars right on your Astrolabe Dial and can also trigger offline reminders if Notifications are enabled.',
  },

  // DISCOVER & EVENTS
  {
    id: 'disc-riddle',
    cat: 'discover',
    q: 'How do Time Portals and Cosmic Detective work?',
    a: 'In ⚡ Discover, tap Time Portals or Historical Thrillers to jump directly to famous eclipses and cosmic events. In Cosmic Detective, solve the Daily Riddle by spinning the dial until the proximity radar locks onto the target date (COLD → WARM → SCORCHING → LOCKED!).',
  },
  {
    id: 'disc-events',
    cat: 'discover',
    q: 'How do I filter eclipses visible in my country?',
    a: 'Open the Events tab from the bottom bar and toggle "Visible Eclipses Only" to see only eclipses visible from your selected country, or "History Only" to see national historical milestones.',
  },

  // PRO, PDF, NOTIFICATIONS & PRIVACY
  {
    id: 'pro-what',
    cat: 'pro',
    q: 'What is included Free vs. Millennia Lifetime Pro ($9.99)?',
    a: 'Free forever: the 2,500-year Astrolabe Dial, Daily Almanac (38 countries, 799 cities, 26 languages), Next 45 Days, Birth Sky, South/North Kundli, Moon Match, Discover & Watch Mode. Millennia Lifetime Pro ($9.99 one-time, no subscription) unlocks Printable Horoscope & Almanac PDFs, Full-Year Auspicious Calendar, 12-Rashi Peyarchi Breakdown, and Custom Offline Notifications.',
  },
  {
    id: 'pro-restore',
    cat: 'pro',
    q: 'How do I restore my Lifetime Pro purchase on a new iPhone?',
    a: 'Open ⚙ Settings → Unlock Millennia Lifetime Pro → tap Restore Purchases while signed into the same Apple ID. Your Lifetime Pro unlock restores immediately at no cost.',
  },
  {
    id: 'pro-notif',
    cat: 'pro',
    q: 'How do Offline Notifications work with timezones?',
    a: 'In ⚙ Settings → Almanac & Sky Notifications, choose your alert categories (Purnima, Amavasya, Ekadashi, Auspicious Days, Peyarchi, Eclipses, Milestones) and timing (Morning 7 AM, Evening Before 8 PM, or 1 Hr Before). All alerts are calculated in your selected city & country timezone and scheduled 100% offline on your iPhone.',
  },
  {
    id: 'pro-privacy',
    cat: 'pro',
    q: 'Where is my data stored, and are predictions guaranteed?',
    a: 'Everything (birth dates, cities, preferences, milestones) is stored strictly on your device — never on external servers — and can be erased anytime via Settings → Reset to Defaults. All astrological, Panchang, Peyarchi, and calendar calculations are informational predictions only; please always verify with alternate or qualified sources before taking any important action.',
  },
];

export const FaqModal = React.memo(
  ({
    visible,
    onBackToSettings,
    onClose,
  }: {
    visible: boolean;
    onBackToSettings: () => void;
    onClose: () => void;
  }) => {
    const [cat, setCat] = useState<FaqCategory>('all');
    const [openId, setOpenId] = useState<string | null>('dial-spin');

    const items = useMemo(
      () => (cat === 'all' ? FAQ_ITEMS : FAQ_ITEMS.filter((i) => i.cat === cat)),
      [cat]
    );

    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close FAQ" />
          <View style={styles.card}>
            <View style={styles.header}>
              <TouchableOpacity onPress={onBackToSettings} hitSlop={HIT_SLOP} style={styles.backBtn}>
                <Text style={styles.backText}>← Settings</Text>
              </TouchableOpacity>
              <View style={{ flex: 1, minWidth: 0, marginLeft: 8 }}>
                <Text style={styles.title}>❓ HELP &amp; FAQ</Text>
                <Text style={styles.sub} numberOfLines={1}>
                  Quick answers for every screen · 100% Offline
                </Text>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.catStrip}
              contentContainerStyle={styles.catStripContent}
            >
              {CATEGORIES.map((c) => {
                const active = cat === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setCat(c.id)}
                    hitSlop={HIT_SLOP}
                    style={[styles.catPill, active && styles.catPillActive]}
                  >
                    <Text style={[styles.catText, active && { color: COLORS.gold }]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <ScrollView style={styles.scroll}>
              {items.map((item) => {
                const expanded = openId === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => setOpenId(expanded ? null : item.id)}
                    style={[styles.faqRow, expanded && styles.faqRowOpen]}
                  >
                    <View style={styles.faqHeader}>
                      <Text style={[styles.faqQ, expanded && { color: COLORS.gold }]}>{item.q}</Text>
                      <Text style={styles.faqChevron}>{expanded ? '−' : '+'}</Text>
                    </View>
                    {expanded && <Text style={styles.faqA}>{item.a}</Text>}
                  </TouchableOpacity>
                );
              })}

              <View style={styles.footerBox}>
                <Text style={styles.footerText}>Still have a question or city request?</Text>
                <View style={styles.footerLinks}>
                  <TouchableOpacity
                    onPress={() => Linking.openURL('mailto:senthil930@gmail.com?subject=Millennia%20App%20Support').catch(() => {})}
                    hitSlop={HIT_SLOP}
                  >
                    <Text style={styles.footerLink}>✉ Email Support</Text>
                  </TouchableOpacity>
                  <Text style={styles.footerDot}>·</Text>
                  <TouchableOpacity
                    onPress={() => Linking.openURL('https://senthilmkm.github.io/millennia/support.html').catch(() => {})}
                    hitSlop={HIT_SLOP}
                  >
                    <Text style={styles.footerLink}>🌐 Online Guide</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  }
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.76)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '86%',
    backgroundColor: '#0A1020',
    borderColor: COLORS.borderGold,
    borderTopColor: COLORS.borderGoldTop,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  backBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  backText: {
    color: COLORS.silver,
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    color: COLORS.gold,
    fontFamily: SERIF_FONT,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sub: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 1,
  },
  catStrip: {
    flexGrow: 0,
    marginBottom: 10,
  },
  catStripContent: {
    gap: 6,
    paddingRight: 8,
  },
  catPill: {
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: 'rgba(255,255,255,0.035)',
  },
  catPillActive: {
    borderColor: COLORS.gold,
    backgroundColor: 'rgba(232, 197, 123, 0.16)',
  },
  catText: {
    color: COLORS.silver,
    fontSize: 11,
    fontWeight: '600',
  },
  scroll: {
    flexGrow: 0,
  },
  faqRow: {
    backgroundColor: COLORS.surfaceHero,
    borderColor: COLORS.borderSubtle,
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    marginBottom: 8,
  },
  faqRowOpen: {
    borderColor: COLORS.borderGold,
    backgroundColor: 'rgba(232, 197, 123, 0.06)',
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  faqQ: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  faqChevron: {
    color: COLORS.gold,
    fontFamily: MONO_FONT,
    fontSize: 16,
    fontWeight: '700',
  },
  faqA: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(226, 232, 240, 0.08)',
    color: COLORS.silver,
    fontSize: 11.8,
    lineHeight: 17.5,
  },
  footerBox: {
    marginTop: 6,
    marginBottom: 4,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderColor: COLORS.borderHairline,
    borderWidth: 1,
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 11,
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  footerLink: {
    color: COLORS.gold,
    fontSize: 11.5,
    fontWeight: '600',
  },
  footerDot: {
    color: COLORS.muted,
  },
});
