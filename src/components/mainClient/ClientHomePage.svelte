<script lang="ts">
  import { link } from 'svelte-spa-router';
  import { DateTime } from 'luxon';
  import { zoomSdkWrapper as zoomSdk } from '../../lib/zoom-sdk-wrapper';
  import { createAppDebugLogger } from '../../lib/debug-log';
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import { SPONSOR_LINKS } from '../../config/sponsor-links';
  import {
    activeSessionQuery,
    aliasMutationReviewItemsQuery,
    sessionListQuery,
    rosterPeopleQuery,
    meetingProfilesQuery,
    aliasMappingsQuery,
  } from '../../lib/repository';

  const sessionRecords = sessionListQuery;
  const activeSession = activeSessionQuery;
  const rosterPeople = rosterPeopleQuery;
  const meetingProfiles = meetingProfilesQuery;
  const aliasMappings = aliasMappingsQuery;
  const reviewItems = aliasMutationReviewItemsQuery;
  const showDesignSystem = import.meta.env.VITE_DISPLAY_DESIGN_DEMO === 'true';
  const log = createAppDebugLogger('client-home-page');

  let pendingReviewCount = $derived(
    ($reviewItems ?? []).filter((item) => item.status === 'pending_review')
      .length
  );

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  function formatDateTime(value?: string) {
    if (!value) {
      return t('未结束', 'Not Ended');
    }
    return DateTime.fromISO(value).toFormat('yyyy-LL-dd HH:mm:ss');
  }

  async function openExternalUrl(url: string) {
    try {
      await zoomSdk.openUrl({ url });
    } catch (error) {
      log.debug('Unable to open external link via Zoom SDK.', error);
    }
  }
</script>

<section class="home-page">
  <header class="home-header">
    <div class="home-header-copy">
      <h2>{t('主页', 'Home')}</h2>
      <p>
        {t(
          '考勤记录、配置和其他设置。',
          'Attendance records, configuration, and settings.'
        )}
      </p>
    </div>
  </header>

  <div class="home-grid">
    <a href="/client/meeting-records/records" class="home-card" use:link>
      <div class="card-topline">
        <span class="card-label">{t('考勤记录', 'Attendance Records')}</span>
        <span class="card-count">{$sessionRecords?.length ?? 0}</span>
      </div>
      <p>
        {t(
          '查看全部考勤记录，并打开记录详情。',
          'Review all records and open record details.'
        )}
      </p>
      <div class="card-meta">
        <span>
          {t('总记录数', 'Total records')}: {$sessionRecords?.length ?? 0}
        </span>
      </div>
      <span class="card-link-indicator">{t('打开', 'Open')} →</span>
    </a>

    <a href="/client/config/roster" class="home-card" use:link>
      <div class="card-topline">
        <span class="card-label"
          >{t('考勤配置', 'Attendance Configuration')}</span
        >
        <span class="card-count">{$rosterPeople?.length ?? 0}</span>
      </div>
      <p>
        {t(
          '管理花名册、考勤配置和昵称匹配，不改变现有导入导出流程。',
          'Manage roster, attendance profiles, and name matching without changing the existing workflows.'
        )}
      </p>
      <div class="card-meta grouped">
        <span>{t('花名册', 'Roster')}: {$rosterPeople?.length ?? 0}</span>
        <span>{t('考勤配置', 'Profiles')}: {$meetingProfiles?.length ?? 0}</span
        >
        <span>{t('名称匹配', 'Matching')}: {$aliasMappings?.length ?? 0}</span>
      </div>
      <span class="card-link-indicator">{t('打开', 'Open')} →</span>
    </a>
    <a href="/client/settings" class="home-card" use:link>
      <div class="card-topline">
        <span class="card-label">{t('其他设置', 'Other Settings')}</span>
        <span class="card-count">⋯</span>
      </div>
      <p>
        {t(
          '导出、恢复完整应用备份，以及更多设置。',
          'Export or restore full app backups and more settings.'
        )}
      </p>
      <span class="card-link-indicator">{t('打开', 'Open')} →</span>
    </a>
  </div>

  {#if showDesignSystem}
    <a href="/client/design-system" class="home-card" use:link>
      <div class="card-topline">
        <span class="card-label">{t('设计系统', 'Design System')}</span>
      </div>
      <p>
        {t(
          'Haven 设计系统参考 — 沉稳权威风格的交互演示。',
          'Haven Design System reference — interactive demo of the Calm Authority style.'
        )}
      </p>
      <span class="card-link-indicator">{t('查看', 'View')} →</span>
    </a>
  {/if}

  <div class="backup-reminder">
    <div class="backup-reminder-icon">⚠</div>
    <div class="backup-reminder-content">
      <strong>{t('数据备份提醒', 'Data Backup Reminder')}</strong>
      <p>
        {t(
          '请定期导出或备份软件数据。Zoom可能会在意想不到的时候清除数据。',
          'Please export or back up your data periodically. Zoom can clear your data at unexpected times.'
        )}
      </p>
    </div>
  </div>

  {#if pendingReviewCount > 0}
    <a href="/client/config/sync-review" class="review-alert" use:link>
      <strong>{t('同步复核待处理', 'Sync Review Pending')}</strong>
      <span>
        {t(
          `当前有 ${pendingReviewCount} 条来自会议端的昵称匹配冲突需要处理。`,
          `${pendingReviewCount} name matching changes from Meeting panel need review.`
        )}
      </span>
    </a>
  {/if}

  {#if $activeSession}
    <div class="active-meeting-strip">
      <strong>{t('当前会议', 'Active Meeting')}</strong>
      <span
        >{$activeSession.meetingTopic ??
          t('未命名会议', 'Untitled Meeting')}</span
      >
      <span>{t('会议编号：', 'Meeting ID: ')}{$activeSession.sessionId}</span>
      <span>
        {t('考勤模式：', 'Attendance Mode: ')}
        {$activeSession.mode === 'roster'
          ? t('花名册模式', 'Roster Mode')
          : t('通用模式', 'Generic Mode')}
      </span>
      <span
        >{t('开始于：', 'Started: ')}{formatDateTime(
          $activeSession.startedAt
        )}</span
      >
    </div>
  {/if}

  <footer class="home-footer" aria-label={t('外部链接', 'External links')}>
    <span class="home-footer-label">{t('更多资源', 'More resources')}</span>
    <div class="home-footer-actions">
      <button
        type="button"
        class="home-footer-link"
        onclick={() => void openExternalUrl('https://www.attendflow.org')}
      >
        {t('访问官网', 'Visit Website')}
      </button>
      <button
        type="button"
        class="home-footer-link"
        onclick={() => void openExternalUrl('https://docs.attendflow.org')}
      >
        {t('打开用户指南', 'Open User Guide')}
      </button>
      {#if SPONSOR_LINKS.kofi}
        <button
          type="button"
          class="home-footer-link"
          onclick={() => void openExternalUrl(SPONSOR_LINKS.kofi)}
        >
          {t('通过 Ko-fi 赞助', 'Support on Ko-fi')}
        </button>
      {/if}
      {#if SPONSOR_LINKS.githubSponsors}
        <button
          type="button"
          class="home-footer-link"
          onclick={() => void openExternalUrl(SPONSOR_LINKS.githubSponsors)}
        >
          {t('通过 GitHub Sponsors 赞助', 'Sponsor on GitHub')}
        </button>
      {/if}
    </div>
  </footer>

  <!-- {#if sessionsNeedingExport.length > 0}
    <div class="export-reminder">
      <strong>{t('下载提醒', 'Download Reminder')}</strong>
      <span>
        {t(
          `有 ${sessionsNeedingExport.length} 份会议信息未下载，请尽快下载以备份数据。`,
          `${sessionsNeedingExport.length} meeting record(s) need to be downloaded for backup.`
        )}
      </span>
    </div>
  {/if} -->
</section>

<style>
  .home-page {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .home-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .home-header-copy h2,
  .home-header-copy p,
  .home-header p {
    margin: 0;
  }

  .home-header-copy {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .home-header-copy h2 {
    font-size: 24px;
    line-height: 1.2;
    font-weight: 700;
    color: var(--haven-text);
  }

  .home-header-copy p {
    max-width: 48rem;
    font-size: 16px;
    color: var(--haven-text-secondary);
  }

  .home-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 1rem;
  }

  .home-card {
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
    min-height: 12rem;
    padding: 1.25rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
    color: var(--haven-text);
    text-decoration: none;
    transition:
      box-shadow var(--haven-transition),
      border-color var(--haven-transition);
  }

  .home-card:hover {
    border-color: var(--haven-primary);
    box-shadow: var(--haven-shadow-md);
  }

  .card-topline {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .card-label {
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .card-count {
    font-size: 1.9rem;
    line-height: 1;
    color: var(--haven-primary);
    font-weight: 700;
  }

  .home-card p {
    margin: 0;
    font-size: 14px;
    color: var(--haven-text-muted);
    line-height: 1.6;
  }

  .card-meta {
    margin-top: auto;
    color: var(--haven-text-muted);
    font-size: 14px;
  }

  .card-meta.grouped {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .card-link-indicator {
    color: var(--haven-primary);
    font-size: 14px;
    font-weight: 600;
  }

  .active-meeting-strip {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    padding: 1rem 1.125rem;
    border: 1px solid var(--haven-info-border);
    border-left: 4px solid var(--haven-info);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-info-bg);
    align-items: center;
    font-size: 14px;
  }

  .review-alert {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    padding: 1rem 1.125rem;
    border: 1px solid var(--haven-danger-border);
    border-left: 4px solid var(--haven-danger);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-danger-bg);
    color: var(--haven-danger);
    text-decoration: none;
  }

  .review-alert:hover {
    box-shadow: var(--haven-shadow-sm);
  }

  .review-alert strong {
    color: var(--haven-danger);
  }

  .review-alert span {
    color: var(--haven-text-secondary);
  }

  .backup-reminder {
    display: flex;
    gap: 0.75rem;
    padding: 1rem 1.125rem;
    border: 1px solid var(--haven-warning-border);
    border-left: 4px solid var(--haven-warning);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-warning-bg);
    align-items: flex-start;
    font-size: 14px;
  }

  .backup-reminder-icon {
    font-size: 1.25rem;
    color: var(--haven-warning);
    flex-shrink: 0;
    line-height: 1.4;
  }

  .backup-reminder-content {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    flex: 1;
  }

  .backup-reminder-content strong {
    font-weight: 600;
    color: var(--haven-warning);
  }

  .backup-reminder-content p {
    margin: 0;
    color: var(--haven-text-secondary);
    line-height: 1.5;
  }

  .home-footer {
    margin-top: 0.25rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    padding: 0.875rem 1rem;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-surface);
  }

  .home-footer-label {
    color: var(--haven-text-secondary);
    font-size: 13px;
    font-weight: 600;
  }

  .home-footer-actions {
    display: inline-flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .home-footer-link {
    border: 1.5px solid transparent;
    border-radius: var(--haven-radius);
    color: var(--haven-primary);
    font-size: var(--haven-font-caption);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-family: inherit;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    transition:
      background var(--haven-transition),
      border-color var(--haven-transition),
      box-shadow var(--haven-transition);
    white-space: nowrap;
    background: transparent;
  }

  .home-footer-link:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .home-footer-link:hover {
    background: var(--haven-primary-wash);
  }

  .active-meeting-strip strong {
    font-weight: 600;
    color: var(--haven-info);
  }

  .active-meeting-strip span {
    color: var(--haven-text-secondary);
  }

  @media (max-width: 720px) {
    .home-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
