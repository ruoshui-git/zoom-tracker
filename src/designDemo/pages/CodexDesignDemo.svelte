<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  const attendanceRows = [
    { id: 1, name: '张晨', pinyin: 'Zhang Chen', group: '美国 - 加州', statusZh: '在场', statusEn: 'Present', statusTone: 'success' },
    { id: 2, name: '李雪', pinyin: 'Li Xue', group: '加拿大 - 多伦多', statusZh: '迟到', statusEn: 'Late', statusTone: 'warning' },
    { id: 3, name: '陈涛', pinyin: 'Chen Tao', group: '中国 - 深圳', statusZh: '早退', statusEn: 'Left Early', statusTone: 'danger' },
  ];

  const filters = [
    { zh: '全部', en: 'All', count: 38, active: true },
    { zh: '在场', en: 'Present', count: 29, active: false },
    { zh: '迟到', en: 'Late', count: 4, active: false },
    { zh: '未匹配', en: 'Unmatched', count: 3, active: false },
    { zh: '范围外', en: 'Out of Scope', count: 2, active: false },
  ];
</script>

<main class="atlas-demo">
  <section class="hero">
    <div class="hero-copy">
      <p class="eyebrow">Codex Atlas</p>
      <h1>{t('面向运营后台的统一视觉提案', 'A Unified Visual Proposal For Operations UI')}</h1>
      <p class="lede">
        {t(
          '这套方案强调大字号、稳定层级、清晰表单和克制的色彩，让会议值守时更耐看，也更不容易出现“这里像另一套产品”的割裂感。',
          'This proposal emphasizes larger type, steady hierarchy, clear forms, and restrained color so the app feels cohesive and reliable during live meeting operations.'
        )}
      </p>
      <div class="hero-actions">
        <button type="button" class="atlas-button atlas-button-primary">{t('采用这套方向', 'Use This Direction')}</button>
        <button type="button" class="atlas-button atlas-button-secondary">{t('查看规范', 'Open Guide')}</button>
      </div>
    </div>

    <div class="hero-panel">
      <div class="hero-stat-card">
        <span class="hero-stat-label">{t('建议基准字号', 'Recommended Base Type')}</span>
        <strong>17px</strong>
      </div>
      <div class="hero-stat-card">
        <span class="hero-stat-label">{t('默认圆角', 'Default Radius')}</span>
        <strong>12px</strong>
      </div>
      <div class="hero-stat-card">
        <span class="hero-stat-label">{t('主按钮规则', 'Primary Button Rule')}</span>
        <strong>{t('仅一个', 'One Only')}</strong>
      </div>
    </div>
  </section>

  <section class="atlas-card section">
    <div class="section-heading">
      <div>
        <p class="section-kicker">{t('设计原则', 'Design Principles')}</p>
        <h2>{t('先统一语法，再统一组件', 'Unify The Grammar Before The Components')}</h2>
      </div>
    </div>

    <div class="principles-grid">
      <article class="principle">
        <h3>{t('1. 类型层级优先', '1. Type Hierarchy First')}</h3>
        <p>{t('正文默认 17px，表单与表格默认不低于 15px。先解决“看不清”，再讨论装饰。', 'Default body text is 17px, and forms/tables should not drop below 15px. Fix readability first, decoration second.')}</p>
      </article>
      <article class="principle">
        <h3>{t('2. 一个主操作，其余退后', '2. One Primary Action')}</h3>
        <p>{t('同一区块只允许一个高强调实心按钮。其余操作统一使用次要或静默样式。', 'Each area gets one highly-emphasized filled button. Everything else uses secondary or quiet styles.')}</p>
      </article>
      <article class="principle">
        <h3>{t('3. 浅底深字，不混用主题', '3. Light Surfaces, Dark Text')}</h3>
        <p>{t('不使用全局 light/dark 自动切换；避免白底白字、深底深字这种来源不明的冲突。', 'Do not rely on automatic light/dark theme switching; avoid accidental white-on-white and dark-on-dark collisions.')}</p>
      </article>
      <article class="principle">
        <h3>{t('4. 语义色只用于状态', '4. Semantic Color For State Only')}</h3>
        <p>{t('蓝色负责主流程，绿色/橙色/红色只负责状态反馈，避免整页“彩色按钮拼盘”。', 'Blue owns the primary flow. Green, orange, and red are reserved for status feedback instead of turning the UI into a rainbow of buttons.')}</p>
      </article>
    </div>
  </section>

  <section class="demo-grid">
    <section class="atlas-card section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">{t('设计令牌', 'Design Tokens')}</p>
          <h2>{t('Codex Atlas 的视觉基准', 'The Codex Atlas Baseline')}</h2>
        </div>
      </div>

      <div class="token-grid">
        <div class="token-block">
          <h3>{t('品牌与中性色', 'Brand And Neutral')}</h3>
          <div class="swatches">
            <div class="swatch-item"><span class="swatch" style="background:#1859d1;"></span><div><strong>--atlas-primary</strong><span>#1859d1</span></div></div>
            <div class="swatch-item"><span class="swatch" style="background:#eff4ff;"></span><div><strong>--atlas-primary-soft</strong><span>#eff4ff</span></div></div>
            <div class="swatch-item"><span class="swatch" style="background:#0f172a;"></span><div><strong>--atlas-text-strong</strong><span>#0f172a</span></div></div>
            <div class="swatch-item"><span class="swatch" style="background:#475569;"></span><div><strong>--atlas-text</strong><span>#475569</span></div></div>
            <div class="swatch-item"><span class="swatch" style="background:#e2e8f0;"></span><div><strong>--atlas-border</strong><span>#e2e8f0</span></div></div>
          </div>
        </div>

        <div class="token-block">
          <h3>{t('字体与间距', 'Type And Spacing')}</h3>
          <ul class="token-list">
            <li><strong>H1</strong> 2.25rem / 36px / 700</li>
            <li><strong>H2</strong> 1.625rem / 26px / 700</li>
            <li><strong>Body</strong> 1.0625rem / 17px / 500</li>
            <li><strong>Dense body</strong> 0.9375rem / 15px / 500</li>
            <li><strong>Radius</strong> 12px standard, 16px panels</li>
            <li><strong>Space rhythm</strong> 8 / 12 / 16 / 24 / 32</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="atlas-card section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">{t('交互控件', 'Controls')}</p>
          <h2>{t('按钮、输入框与状态标签', 'Buttons, Inputs, And Status')}</h2>
        </div>
      </div>

      <div class="control-stack">
        <div class="control-group">
          <h3>{t('按钮', 'Buttons')}</h3>
          <div class="button-row">
            <button type="button" class="atlas-button atlas-button-primary">{t('保存设置', 'Save Settings')}</button>
            <button type="button" class="atlas-button atlas-button-secondary">{t('导出 CSV', 'Export CSV')}</button>
            <button type="button" class="atlas-button atlas-button-quiet">{t('稍后处理', 'Later')}</button>
            <button type="button" class="atlas-button atlas-button-danger">{t('删除记录', 'Delete Record')}</button>
          </div>
          <p class="microcopy">{t('规则：默认使用描边次按钮。只有当前区域最重要的一项，才使用实心主按钮。', 'Rule: default to outlined secondary buttons. Only the most important action in a region gets the filled primary style.')}</p>
        </div>

        <div class="control-group">
          <h3>{t('表单输入', 'Form Inputs')}</h3>
          <div class="form-grid">
            <label class="field">
              <span>{t('姓名', 'Name')}</span>
              <input type="text" value="张晨" />
            </label>
            <label class="field">
              <span>{t('拼音', 'Pinyin')}</span>
              <input type="text" value="Zhang Chen" />
            </label>
            <label class="field">
              <span>{t('所属分组', 'Group')}</span>
              <select><option>{t('美国 - 加州', 'US - California')}</option></select>
            </label>
            <label class="field">
              <span>{t('备注', 'Notes')}</span>
              <textarea rows="3">{t('输入框始终浅底深字，焦点统一蓝色描边。', 'Inputs always use light surfaces with dark text and a blue focus ring.')}</textarea>
            </label>
          </div>
        </div>

        <div class="control-group">
          <h3>{t('状态标签', 'Status Chips')}</h3>
          <div class="chip-row">
            <span class="status-chip tone-success">{t('在场', 'Present')}</span>
            <span class="status-chip tone-warning">{t('迟到', 'Late')}</span>
            <span class="status-chip tone-danger">{t('早退', 'Left Early')}</span>
            <span class="status-chip tone-neutral">{t('未匹配', 'Unmatched')}</span>
            <span class="status-chip tone-info">{t('已返回', 'Returned')}</span>
          </div>
        </div>
      </div>
    </section>
  </section>

  <section class="atlas-card section">
    <div class="section-heading">
      <div>
        <p class="section-kicker">{t('列表界面', 'List Surface')}</p>
        <h2>{t('这应该成为主工作流的默认长相', 'This Should Be The Default Shape Of A Main Workflow')}</h2>
      </div>
      <div class="toolbar-actions">
        <button type="button" class="atlas-button atlas-button-secondary">{t('筛选', 'Filter')}</button>
        <button type="button" class="atlas-button atlas-button-primary">{t('新增成员', 'Add Person')}</button>
      </div>
    </div>

    <div class="list-shell">
      <div class="list-top">
        <div class="filter-row">
          {#each filters as filter}
            <button type="button" class:active-filter={filter.active} class="filter-chip">
              <span>{t(filter.zh, filter.en)}</span>
              <span class="chip-count">{filter.count}</span>
            </button>
          {/each}
        </div>
        <div class="meta-strip">
          <span>{t('今日会议 | 38 人', 'Today | 38 participants')}</span>
          <span>{t('当前状态更新时间 14:32', 'Last updated 14:32')}</span>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('姓名', 'Name')}</th>
              <th>{t('拼音', 'Pinyin')}</th>
              <th>{t('分组', 'Group')}</th>
              <th>{t('状态', 'Status')}</th>
              <th>{t('操作', 'Actions')}</th>
            </tr>
          </thead>
          <tbody>
            {#each attendanceRows as row}
              <tr>
                <td><div class="name-stack"><strong>{row.name}</strong><span>{t('花名册成员', 'Roster Person')}</span></div></td>
                <td>{row.pinyin}</td>
                <td>{row.group}</td>
                <td><span class={`status-chip tone-${row.statusTone}`}>{t(row.statusZh, row.statusEn)}</span></td>
                <td><div class="row-actions"><button type="button" class="atlas-button atlas-button-quiet atlas-button-small">{t('详情', 'Details')}</button><button type="button" class="atlas-button atlas-button-secondary atlas-button-small">{t('修正', 'Adjust')}</button></div></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <section class="demo-grid">
    <section class="atlas-card section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">{t('卡片与提醒', 'Cards And Alerts')}</p>
          <h2>{t('信息块需要稳定，不要每张都像营销海报', 'Information Blocks Should Feel Stable, Not Promotional')}</h2>
        </div>
      </div>

      <div class="alert-stack">
        <div class="inline-alert alert-info">
          <strong>{t('同步正常', 'Sync Healthy')}</strong>
          <span>{t('Meeting 与 Main Client 已连接，配置快照可手动推送。', 'Meeting and Main Client are connected. Config snapshots can be pushed manually.')}</span>
        </div>
        <div class="inline-alert alert-warning">
          <strong>{t('检测到范围外成员', 'Out-of-Scope People Detected')}</strong>
          <span>{t('建议保留可见，但用柔和警示样式提醒，而不是高饱和大面积色块。', 'Keep them visible, but use a soft warning treatment instead of large saturated blocks.')}</span>
        </div>
      </div>

      <div class="card-grid">
        <article class="mini-card">
          <p class="mini-label">{t('进行中会议', 'Live Meeting')}</p>
          <strong>Sunday CN Group 01</strong>
          <span>{t('用更厚一点的标题字重做结构，不依赖太多颜色。', 'Use slightly heavier title weight for structure instead of relying on more color.')}</span>
        </article>
        <article class="mini-card">
          <p class="mini-label">{t('待处理项目', 'Pending Items')}</p>
          <strong>5</strong>
          <span>{t('批量审核、别名复核、未导出的会话。', 'Batch review, alias review, and unexported sessions.')}</span>
        </article>
      </div>
    </section>

    <section class="atlas-card section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">{t('迁移建议', 'Migration Advice')}</p>
          <h2>{t('把风格统一工作拆成可执行清单', 'Turn The Styling Work Into An Executable Checklist')}</h2>
        </div>
      </div>

      <ol class="migration-list">
        <li>{t('先清理全局基础层：移除 Vite 默认的深浅主题混用、默认按钮皮肤和居中容器假设。', 'Clean the global base layer first: remove Vite starter light/dark mixing, default button skin, and centered app-shell assumptions.')}</li>
        <li>{t('提炼共享 tokens 与基础类：按钮、输入框、标签、卡片、表格、分区标题。', 'Extract shared tokens and base classes for buttons, inputs, tags, cards, tables, and section headers.')}</li>
        <li>{t('先改共用组件，再改页面：DataTable、SlideOverPanel、ConfirmDialog、ClientSecondaryPage。', 'Convert shared components before page-by-page work: DataTable, SlideOverPanel, ConfirmDialog, ClientSecondaryPage.')}</li>
        <li>{t('最后做页面巡检，专门找残留的硬编码圆角、颜色和字号。', 'Finish with a page audit focused on leftover hardcoded radius, colors, and font sizes.')}</li>
      </ol>
    </section>
  </section>
</main>

<style>
  :global(.page-content > .atlas-demo) {
    --atlas-bg: #f6f8fc;
    --atlas-surface: #ffffff;
    --atlas-surface-soft: #f8fbff;
    --atlas-border: #e2e8f0;
    --atlas-border-strong: #cbd5e1;
    --atlas-text-strong: #0f172a;
    --atlas-text: #475569;
    --atlas-text-soft: #64748b;
    --atlas-primary: #1859d1;
    --atlas-primary-strong: #1246a7;
    --atlas-primary-soft: #eff4ff;
    --atlas-success: #18794e;
    --atlas-success-soft: #ecfdf3;
    --atlas-warning: #b86b00;
    --atlas-warning-soft: #fff6e5;
    --atlas-danger: #c23d3d;
    --atlas-danger-soft: #fff0f0;
    --atlas-info: #1d78b5;
    --atlas-info-soft: #edf7ff;
    --atlas-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
    --atlas-radius-sm: 10px;
    --atlas-radius-md: 12px;
    --atlas-radius-lg: 16px;
    --atlas-space-4: 1.5rem;
    --atlas-space-5: 2rem;
    font-family: 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
    color: var(--atlas-text-strong);
  }

  .atlas-demo { display: grid; gap: var(--atlas-space-4); }
  .hero, .atlas-card { background: var(--atlas-surface); border: 1px solid var(--atlas-border); border-radius: var(--atlas-radius-lg); box-shadow: var(--atlas-shadow); }
  .hero { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(280px, 0.9fr); gap: var(--atlas-space-4); padding: var(--atlas-space-5); background: linear-gradient(180deg, rgba(24, 89, 209, 0.06), rgba(24, 89, 209, 0)), var(--atlas-surface); }
  .eyebrow, .section-kicker, .mini-label, .hero-stat-label { margin: 0 0 0.5rem; font-size: 0.8125rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--atlas-text-soft); }
  h1, h2, h3, p { margin: 0; }
  .hero h1 { max-width: 12ch; font-size: 2.25rem; line-height: 1.08; font-weight: 700; letter-spacing: -0.03em; }
  .lede { margin-top: 1rem; max-width: 62ch; font-size: 1.0625rem; line-height: 1.7; color: var(--atlas-text); }
  .hero-actions, .button-row, .chip-row, .toolbar-actions, .row-actions, .filter-row { display: flex; flex-wrap: wrap; gap: 0.75rem; }
  .hero-actions { margin-top: 1.5rem; }
  .hero-panel { display: grid; gap: 1rem; align-content: start; }
  .hero-stat-card, .mini-card { padding: 1.25rem; background: var(--atlas-surface-soft); border: 1px solid var(--atlas-border); border-radius: var(--atlas-radius-md); }
  .hero-stat-card strong, .mini-card strong { display: block; font-size: 1.375rem; line-height: 1.2; }
  .section { padding: var(--atlas-space-4); }
  .section-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1.25rem; }
  .section-heading h2 { font-size: 1.625rem; line-height: 1.2; font-weight: 700; letter-spacing: -0.02em; }
  .principles-grid, .token-grid, .demo-grid, .card-grid, .form-grid { display: grid; gap: 1rem; }
  .principles-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .token-grid, .demo-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .principle, .token-block, .control-group { padding: 1.25rem; background: var(--atlas-surface-soft); border: 1px solid var(--atlas-border); border-radius: var(--atlas-radius-md); }
  .principle h3, .token-block h3, .control-group h3 { margin-bottom: 0.75rem; font-size: 1.125rem; line-height: 1.3; }
  .principle p, .token-list, .microcopy, .mini-card span, .migration-list li { font-size: 0.9875rem; line-height: 1.7; color: var(--atlas-text); }
  .swatches { display: grid; gap: 0.75rem; }
  .swatch-item { display: flex; gap: 0.75rem; align-items: center; }
  .swatch { width: 2rem; height: 2rem; border-radius: 999px; border: 1px solid rgba(15, 23, 42, 0.08); flex-shrink: 0; }
  .swatch-item strong, .swatch-item span { display: block; }
  .swatch-item span { font-size: 0.875rem; color: var(--atlas-text-soft); }
  .token-list, .migration-list { padding-left: 1.2rem; margin: 0; }
  .control-stack, .alert-stack { display: grid; gap: 1rem; }
  .atlas-button, .filter-chip { min-height: 2.75rem; padding: 0.7rem 1rem; border-radius: var(--atlas-radius-md); border: 1px solid transparent; font: inherit; font-size: 0.975rem; font-weight: 600; line-height: 1.2; cursor: pointer; transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease; }
  .atlas-button-primary { background: var(--atlas-primary); border-color: var(--atlas-primary); color: #ffffff; }
  .atlas-button-primary:hover { background: var(--atlas-primary-strong); border-color: var(--atlas-primary-strong); }
  .atlas-button-secondary { background: #ffffff; border-color: var(--atlas-border-strong); color: var(--atlas-text-strong); }
  .atlas-button-secondary:hover, .filter-chip:hover { background: #f8fafc; border-color: var(--atlas-primary); }
  .atlas-button-quiet { background: transparent; border-color: transparent; color: var(--atlas-text); }
  .atlas-button-quiet:hover { background: #f1f5f9; }
  .atlas-button-danger { background: #ffffff; color: var(--atlas-danger); border-color: rgba(194, 61, 61, 0.28); }
  .atlas-button-danger:hover { background: var(--atlas-danger-soft); border-color: var(--atlas-danger); }
  .atlas-button-small { min-height: 2.2rem; padding: 0.5rem 0.75rem; font-size: 0.9rem; }
  .field { display: grid; gap: 0.5rem; }
  .field span { font-size: 0.95rem; font-weight: 600; color: var(--atlas-text-strong); }
  .field input, .field select, .field textarea { width: 100%; padding: 0.8rem 0.9rem; border: 1px solid var(--atlas-border-strong); border-radius: var(--atlas-radius-sm); background: #ffffff; color: var(--atlas-text-strong); font: inherit; font-size: 0.9875rem; line-height: 1.5; box-sizing: border-box; }
  .field input:focus, .field select:focus, .field textarea:focus { outline: none; border-color: var(--atlas-primary); box-shadow: 0 0 0 3px rgba(24, 89, 209, 0.14); }
  .status-chip { display: inline-flex; align-items: center; min-height: 2rem; padding: 0.35rem 0.75rem; border: 1px solid transparent; border-radius: 999px; font-size: 0.9rem; font-weight: 700; line-height: 1.1; }
  .tone-success { background: var(--atlas-success-soft); color: var(--atlas-success); border-color: rgba(24, 121, 78, 0.18); }
  .tone-warning { background: var(--atlas-warning-soft); color: var(--atlas-warning); border-color: rgba(184, 107, 0, 0.18); }
  .tone-danger { background: var(--atlas-danger-soft); color: var(--atlas-danger); border-color: rgba(194, 61, 61, 0.18); }
  .tone-neutral { background: #f1f5f9; color: var(--atlas-text); border-color: rgba(71, 85, 105, 0.12); }
  .tone-info { background: var(--atlas-info-soft); color: var(--atlas-info); border-color: rgba(29, 120, 181, 0.18); }
  .list-shell { border: 1px solid var(--atlas-border); border-radius: var(--atlas-radius-md); overflow: hidden; background: var(--atlas-surface-soft); }
  .list-top { display: grid; gap: 1rem; padding: 1rem; border-bottom: 1px solid var(--atlas-border); background: #ffffff; }
  .filter-chip { display: inline-flex; align-items: center; gap: 0.5rem; background: #ffffff; border-color: var(--atlas-border); color: var(--atlas-text); }
  .active-filter { background: var(--atlas-primary-soft); color: var(--atlas-primary); border-color: rgba(24, 89, 209, 0.28); }
  .chip-count { display: inline-flex; align-items: center; justify-content: center; min-width: 1.5rem; height: 1.5rem; padding: 0 0.35rem; border-radius: 999px; background: rgba(15, 23, 42, 0.06); font-size: 0.8rem; font-weight: 700; }
  .meta-strip { display: flex; flex-wrap: wrap; gap: 1rem; font-size: 0.9rem; color: var(--atlas-text-soft); }
  .table-wrap { overflow-x: auto; background: #ffffff; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 0.95rem 1rem; border-bottom: 1px solid var(--atlas-border); text-align: left; vertical-align: middle; font-size: 0.95rem; }
  th { background: #f8fbff; color: var(--atlas-text-strong); font-size: 0.875rem; font-weight: 700; letter-spacing: 0.02em; }
  tbody tr:hover { background: #fbfdff; }
  .name-stack { display: grid; gap: 0.15rem; }
  .name-stack strong { font-size: 1rem; line-height: 1.3; }
  .name-stack span { font-size: 0.86rem; color: var(--atlas-text-soft); }
  .inline-alert { display: grid; gap: 0.4rem; padding: 1rem 1.1rem; border: 1px solid transparent; border-radius: var(--atlas-radius-md); }
  .inline-alert strong { font-size: 1rem; line-height: 1.3; }
  .inline-alert span { font-size: 0.9375rem; line-height: 1.6; color: var(--atlas-text); }
  .alert-info { background: var(--atlas-info-soft); border-color: rgba(29, 120, 181, 0.18); }
  .alert-warning { background: var(--atlas-warning-soft); border-color: rgba(184, 107, 0, 0.18); }
  .mini-card { display: grid; gap: 0.45rem; }
  @media (max-width: 960px) { .hero, .token-grid, .demo-grid { grid-template-columns: 1fr; } }
  @media (max-width: 720px) {
    .hero, .section { padding: 1rem; }
    .hero h1 { font-size: 1.8rem; max-width: none; }
    .principles-grid, .form-grid, .card-grid { grid-template-columns: 1fr; }
    .section-heading { flex-direction: column; align-items: stretch; }
  }
</style>
