<script lang="ts">
  import { link } from 'svelte-spa-router';
  import { DateTime } from 'luxon';
  import { pickText, uiLanguage } from '../../lib/i18n';
  import {
    activeSessionQuery,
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

  let sessionsNeedingExport = $derived(
    ($sessionRecords ?? []).filter(
      (session) => !session.isActive && session.endedAt && session.needsExport
    )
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
</script>

<section class="home-page">
  <header class="home-header">
    <h2>{t('主页', 'Home')}</h2>
    <p>
      {t(
        '会议记录、考勤配置和其他设置。',
        'Meeting records, attendance configuration, and settings.'
      )}
    </p>
  </header>

  <div class="home-grid">
    <a href="/client/meeting-records/records" class="home-card" use:link>
      <div class="card-topline">
        <span class="card-label">{t('会议记录', 'Meeting Records')}</span>
        <span class="card-count">{$sessionRecords?.length ?? 0}</span>
      </div>
      <p>
        {t(
          '查看全部会议记录，并打开记录详情。',
          'Review all records and open record details.'
        )}
      </p>
      <div class="card-meta">
        <span>
          {t('总记录数', 'Total records')}: {$sessionRecords?.length ?? 0}
        </span>
      </div>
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
          '管理花名册、会议配置和 Zoom 名称匹配，不改变现有导入导出流程。',
          'Manage roster, meeting profiles, and Zoom name matching without changing the existing workflows.'
        )}
      </p>
      <div class="card-meta grouped">
        <span>{t('花名册', 'Roster')}: {$rosterPeople?.length ?? 0}</span>
        <span>{t('会议配置', 'Profiles')}: {$meetingProfiles?.length ?? 0}</span
        >
        <span>{t('名称匹配', 'Matching')}: {$aliasMappings?.length ?? 0}</span>
      </div>
    </a>

    <a href="/client/settings" class="home-card" use:link>
      <div class="card-topline">
        <span class="card-label">{t('其他设置', 'Other Settings')}</span>
        <span class="card-count">⋯</span>
      </div>
      <p>
        {t(
          '导出或恢复完整应用备份，并为后续设置选项预留空间。',
          'Export or restore full app backups, with room for future settings.'
        )}
      </p>
      <div class="card-meta">
        <span>{t('含完整备份/恢复', 'Includes full backup/restore')}</span>
      </div>
    </a>
  </div>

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
    gap: 1rem;
  }

  .home-header h2,
  .home-header p {
    margin: 0;
  }

  .home-header p {
    margin-top: 0.35rem;
    color: #667085;
  }

  .home-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 1rem;
  }

  .home-card {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    min-height: 12rem;
    padding: 1.15rem;
    border: 1px solid #d6dfeb;
    border-radius: 18px;
    background:
      radial-gradient(
        circle at top right,
        rgba(11, 92, 171, 0.08),
        transparent 42%
      ),
      linear-gradient(180deg, #ffffff 0%, #f8fbff 100%);
    color: #1f2937;
    text-decoration: none;
    transition:
      transform 0.16s ease,
      box-shadow 0.16s ease,
      border-color 0.16s ease;
  }

  .home-card:hover {
    transform: translateY(-2px);
    border-color: #0b5cab;
    box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
  }

  .card-topline {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .card-label {
    font-size: 1.05rem;
    font-weight: 600;
  }

  .card-count {
    font-size: 1.9rem;
    line-height: 1;
    color: #0b5cab;
    font-weight: 700;
  }

  .home-card p {
    margin: 0;
    color: #475467;
    line-height: 1.5;
  }

  .card-meta {
    margin-top: auto;
    color: #667085;
    font-size: 0.9rem;
  }

  .card-meta.grouped {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .active-meeting-strip,
  .export-reminder {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    padding: 0.9rem 1rem;
    border-radius: 14px;
    border: 1px solid #d6dfeb;
    background: #ffffff;
    align-items: center;
    font-size: 0.9rem;
  }

  .active-meeting-strip {
    background: #f8fbff;
  }

  .export-reminder {
    background: #fff9e6;
    border-color: #f5d66b;
  }

  .active-meeting-strip strong,
  .export-reminder strong {
    font-weight: 600;
    color: #1f2937;
  }

  .active-meeting-strip span,
  .export-reminder span {
    color: #475467;
  }
</style>
