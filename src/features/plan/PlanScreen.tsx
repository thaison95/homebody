import { useTranslation } from 'react-i18next';

import { Banner } from '@/components/Banner';
import { ButtonLink } from '@/components/Button';
import { Page } from '@/components/Layout';
import { Panel } from '@/components/Panel';
import { Section } from '@/components/Section';
import { Segmented } from '@/components/Segmented';
import type { ProgramId } from '@/engine';
import { routeHref } from '@/lib/router';
import { useToday } from '@/lib/useToday';
import { actions, firstMissed, nextSession, useAppStore, usePlan } from '@/store';

import { BlockCard } from './BlockCard';
import { MissedBanner } from './MissedBanner';
import { NextBlockPanel } from './NextBlockPanel';
import styles from './PlanScreen.module.css';
import { TodayHero } from './TodayHero';
import { VolumePanel } from './VolumePanel';
import { WeekList } from './WeekList';
import { WeekStrip } from './WeekStrip';

const PROGRAMS: readonly ProgramId[] = ['auto', 'badminton_30', 'badminton_15'];

export function PlanScreen() {
  const { t } = useTranslation();
  const today = useToday();
  const { plan, volume } = usePlan();
  const setupDone = useAppStore((store) => store.state.setupDone);
  const program = useAppStore((store) => store.state.program ?? 'auto');
  const upcoming = useAppStore((store) => nextSession(plan.sessions, store.state, today));
  const missed = useAppStore((store) => firstMissed(plan.sessions, store.state, today));

  return (
    <Page>
      {!setupDone && (
        <Banner
          actions={
            <ButtonLink size="sm" href={routeHref({ name: 'settings' })}>
              {t('plan.sample.cta')}
            </ButtonLink>
          }
        >
          <strong>{t('plan.sample.title')}</strong> {t('plan.sample.body')}
        </Banner>
      )}

      <Segmented
        look="tabs"
        legend={t('programs.label')}
        value={program}
        onChange={(value) => actions.setProgram(value)}
        options={PROGRAMS.map((id) => ({ value: id, label: t(`programs.${id}.short`) }))}
      />

      {plan.sessions.length === 0 ? (
        <Panel>
          <h1 className={styles.heading}>{t('nav.plan')}</h1>
          <p>{t('plan.empty')}</p>
        </Panel>
      ) : (
        <>
          {missed && (
            <MissedBanner session={missed} sessions={plan.sessions} today={today} context="plan" />
          )}

          <div className={styles.overviewGrid}>
            <div className={styles.sideStack}>
              {upcoming ? (
                <TodayHero session={upcoming} today={today} />
              ) : (
                <Section title={t('plan.blockDone.title')} description={t('plan.blockDone.body')} />
              )}
              <BlockCard sessions={plan.sessions} today={today} />
              <WeekStrip sessions={plan.sessions} today={today} />
            </div>
            <div className={styles.sideStack}>
              <VolumePanel volume={volume} />
            </div>
          </div>

          <h2 className={styles.heading}>{t('plan.allSessions')}</h2>
          <WeekList sessions={plan.sessions} today={today} />
          <NextBlockPanel sessions={plan.sessions} today={today} />
        </>
      )}
    </Page>
  );
}
