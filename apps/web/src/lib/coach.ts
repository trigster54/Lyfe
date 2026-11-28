// Builds "Ask Claude" prompts from Sam's own data. Nothing is sent anywhere by this file:
// the text is shown for editing first, then opened in a Claude chat only when Sam taps.
import type { Vault } from './vault';
import { todayId } from './date';
import { getCache, type WhoopDay } from '../modules/health/whoop';
import { computeTargets, type Profile } from '../modules/nutrition/targets';
import { getDay, PROFILE, totals } from '../modules/nutrition/store';
import { addDays, expiringSoon, PANTRY, type PantryItem } from '../modules/nutrition/pantry';
import { DEFAULT_CLUB, sessionsOn, type ClubLog, type ClubSession } from '../modules/training/club';
import { CLUB, CLUB_LOG, PROGRAMME, SESSIONS } from '../modules/training/keys';
import { TEMPLATES, type Programme, type Session } from '../modules/training/program';

const GOAL = { cut: 'lose fat', recomp: 'lose fat while building muscle', maintain: 'maintain', bulk: 'build muscle' } as const;
const DAY = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

function whoopLines(days: WhoopDay[]): string[] {
  if (!days.length) return ['WHOOP: not connected.'];
  return [
    'WHOOP, most recent first:',
    ...days
      .slice(0, 7)
      .map(
        (d) =>
          `- ${DAY(d.date)}: recovery ${d.recovery ?? '?'}%, HRV ${d.hrv ?? '?'} ms, resting HR ${d.restingHr ?? '?'}, sleep ${d.sleepHours ?? '?'} h, strain ${d.strain ?? '?'}`,
      ),
  ];
}

const ABOUT =
  "About me: Loughborough University foundation-year Mechanical Engineering student, AU Lifesaving club member and summer beach lifeguard. I'm using an app I built called Lyfe to track this.";

export async function trainingPrompt(v: Vault): Promise<string> {
  const today = todayId();
  const [cache, club, logs, programme, sessions, profile] = await Promise.all([
    getCache(v),
    v.get<ClubSession[]>(CLUB, 'schedule'),
    v.list<ClubLog>(CLUB_LOG),
    v.get<Programme>(PROGRAMME, 'me'),
    v.list<Session>(SESSIONS),
    v.get<Profile>(PROFILE, 'me'),
  ]);
  const sched = club ?? DEFAULT_CLUB;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, -6 + i));
  const logLines = week.flatMap((d) =>
    sessionsOn(sched, d).map((s) => {
      const l = logs.find((r) => r.id === `${d}:${s.id}`)?.value;
      const what = !l
        ? 'not logged'
        : l.status !== 'done'
          ? l.status
          : [
              'done',
              l.whoop ? `WHOOP strain ${l.whoop.strain}, ${l.whoop.minutes} min${l.whoop.avgHr ? `, avg HR ${l.whoop.avgHr}` : ''}` : '',
              l.rpe ? `my RPE ${l.rpe}` : '',
              !l.whoop && l.minutes ? `${l.minutes} min` : '',
            ]
              .filter(Boolean)
              .join(', ');
      return `- ${DAY(d)} ${s.start} ${s.name}: ${what}${l?.note ? ` (${l.note})` : ''}`;
    }),
  );
  const ahead = [0, 1, 2].flatMap((i) => {
    const d = addDays(today, i);
    return sessionsOn(sched, d)
      .filter((s) => !logs.some((r) => r.id === `${d}:${s.id}`))
      .map((s) => `- ${DAY(d)} ${s.start}–${s.end} ${s.name}`);
  });
  const gym = sessions
    .map((r) => r.value)
    .filter((s) => s.finishedAt)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
    .map(
      (s) =>
        `- ${DAY(s.date)} ${s.dayName}: ${s.exercises
          .map(
            (e) =>
              `${e.name} ${e.sets
                .filter((x) => x.done)
                .map((x) => `${x.weight}kg×${x.reps}`)
                .join(', ')}`,
          )
          .join('; ')}`,
    );
  const template = programme && TEMPLATES.find((t) => t.id === programme.templateId);

  return [
    "Act as my training coach. Use the data below to tell me how hard to go today and over the next couple of days, and anything I should change. Be specific and brief, and ask me if something's missing.",
    '',
    ABOUT,
    profile ? `Goal: ${GOAL[profile.goal]}. ${profile.age} y, ${profile.heightCm} cm, ${profile.weightKg} kg.` : '',
    '',
    ...whoopLines(cache?.days ?? []),
    '',
    'Club sessions in the last 7 days:',
    ...(logLines.length ? logLines : ['- none scheduled']),
    '',
    'Coming up:',
    ...(ahead.length ? ahead : ['- nothing scheduled']),
    '',
    template ? `Gym programme: ${template.name}.` : 'No gym programme yet.',
    ...(gym.length ? ['Recent gym sessions:', ...gym] : []),
  ]
    .filter((l, i, a) => l !== '' || a[i - 1] !== '')
    .join('\n')
    .trim();
}

export async function nutritionPrompt(v: Vault): Promise<string> {
  const today = todayId();
  const [cache, profile, day, pantry] = await Promise.all([
    getCache(v),
    v.get<Profile>(PROFILE, 'me'),
    getDay(v, today),
    v.list<PantryItem>(PANTRY),
  ]);
  const days = cache?.days ?? [];
  const t = profile ? computeTargets(profile, days, today) : undefined;
  const eaten = totals(day.entries);
  const soon = expiringSoon(
    pantry.map((r) => r.value),
    today,
  );
  const r = Math.round;
  return [
    'Act as my nutrition coach. Based on the data below, suggest what to eat for the rest of today to hit my targets, using what I have that needs using up where possible. Keep it simple, student-budget and UK-supermarket friendly.',
    '',
    ABOUT,
    profile
      ? `Goal: ${GOAL[profile.goal]}. ${profile.age} y, ${profile.sex}, ${profile.heightCm} cm, ${profile.weightKg} kg.${profile.notes ? ` Dietary notes: ${profile.notes}.` : ''}`
      : 'No profile set yet.',
    t
      ? `Today's targets: ${t.kcal} kcal, ${t.protein} g protein, ${t.carbs} g carbs, ${t.fat} g fat (expected burn today ${t.projected} kcal from ${t.basis === 'whoop' ? 'WHOOP' : 'an estimate'}${t.burnedSoFar != null ? `, ${t.burnedSoFar} kcal burned so far` : ''}). I want to stay in a calorie deficit.`
      : '',
    `Eaten so far today: ${r(eaten.kcal)} kcal, ${r(eaten.protein)} g protein, ${r(eaten.carbs)} g carbs, ${r(eaten.fat)} g fat.`,
    ...(day.entries.length ? ['Foods so far: ' + day.entries.map((e) => e.name).join(', ') + '.'] : []),
    soon.length ? `Use up soon: ${soon.map((i) => i.name).join(', ')}.` : '',
    days[0] ? `Today's WHOOP: recovery ${days[0].recovery ?? '?'}%, strain ${days[0].strain ?? '?'}.` : '',
  ]
    .filter((l, i, a) => l !== '' || (i > 0 && a[i - 1] !== ''))
    .join('\n')
    .trim();
}

/** A short "how should today go" prompt for the Daily outlook banner. No PTSD or finance data. */
export async function dailyPrompt(v: Vault): Promise<string> {
  const today = todayId();
  const [cache, club, logs, profile, day] = await Promise.all([
    getCache(v),
    v.get<ClubSession[]>(CLUB, 'schedule'),
    v.list<ClubLog>(CLUB_LOG),
    v.get<Profile>(PROFILE, 'me'),
    getDay(v, today),
  ]);
  const days = cache?.days ?? [];
  const t = profile ? computeTargets(profile, days, today) : undefined;
  const eaten = totals(day.entries);
  const sessions = sessionsOn(club ?? DEFAULT_CLUB, today).map((s) => {
    const l = logs.find((r) => r.id === `${today}:${s.id}`)?.value;
    return `- ${s.start}–${s.end} ${s.name}${l ? ` (${l.status})` : ''}`;
  });
  return [
    'Give me a short outlook for today: how hard to push, what to eat around training, and one thing to focus on. Keep it to a few bullet points.',
    '',
    ABOUT,
    profile ? `Goal: ${GOAL[profile.goal]}.` : '',
    '',
    ...whoopLines(days).slice(0, 4),
    '',
    'Club sessions today:',
    ...(sessions.length ? sessions : ['- none']),
    '',
    t
      ? `Food targets today: ${t.kcal} kcal, ${t.protein} g protein. Eaten so far: ${Math.round(eaten.kcal)} kcal, ${Math.round(eaten.protein)} g protein.`
      : '',
  ]
    .filter((l, i, a) => l !== '' || (i > 0 && a[i - 1] !== ''))
    .join('\n')
    .trim();
}
