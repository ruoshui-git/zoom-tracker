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
  ];
</script>

<main class="meridian-demo">
  <section class="hero">
    <div class="hero-copy">
      <p class="eyebrow">Cursor Meridian</p>
      <h1>{t('清晰航程：为大字号运营界面定锚', 'Cursor Meridian: Anchor A Large-Type Operations UI')}</h1>
      <p class="lede">
        {t(
          '本提案由 Cursor 助手起草：以 18px 正文为默认、固定浅色工作面、单一主按钮语义，减少圆角与填充混用。动画仅保留焦点环，避免花哨动效。',
          'Drafted by the Cursor assistant: 18px body as default, fixed light surfaces, one primary action per region, and consistent radius and fill rules. Motion is limited to focus rings—no decorative animation.'
        )}
      </p>
      <div class="hero-actions">
        <button type="button" class="mr-btn mr-btn-primary">{t('采用方向评审', 'Review This Direction')}</button>
        <button type="button" class="mr-btn mr-btn-secondary">{t('打开提案说明', 'Open Proposal Doc')}</button>
      </div>
    </div>

    <div class="hero-panel">
      <div class="hero-stat-card">
        <span class="hero-stat-label">{t('正文基准', 'Body Size')}</span>
        <strong>18px</strong>
      </div>
      <div class="hero-stat-card">
        <span class="hero-stat-label">{t('控件圆角', 'Control Radius')}</span>
        <strong>10px</strong>
      </div>
      <div class="hero-stat-card">
        <span class="hero-stat-label">{t('卡片圆角', 'Surface Radius')}</span>
        <strong>14px</strong>
      </div>
    </div>
  </section>

  <section class="mr-card section">
    <div class="section-heading">
      <div>
        <p class="section-kicker">{t('原则', 'Principles')}</p>
        <h2>{t('先读得清，再谈好看', 'Readable First, Decorative Second')}</h2>
      </div>
    </div>

    <div class="principles-grid">
      <article class="principle">
        <h3>{t('1. 字号下限', '1. Minimum Type Sizes')}</h3>
        <p>
          {t(
            '正文 18px；表格与表单控件不低于 16px。辅助说明可降至 15px，但不得用于主要数据。',
            'Body is 18px; tables and form controls stay at 16px or above. Helper text may go to 15px but not for primary data.'
          )}
        </p>
      </article>
      <article class="principle">
        <h3>{t('2. 圆角两套', '2. Two Radius Families')}</h3>
        <p>
          {t(
            '按钮、输入、下拉统一 10px；卡片与分区 14px；筛选与状态使用胶囊（全圆角），避免同一屏混用多种“方角程度”。',
            'Buttons, inputs, and selects use 10px; cards and sections use 14px; filters and status use pills. Avoid mixing unrelated corner styles on one screen.'
          )}
        </p>
      </article>
      <article class="principle">
        <h3>{t('3. 颜色不抢戏', '3. Color Stays Quiet')}</h3>
        <p>
          {t(
            '靛青主色只服务主流程与焦点；语义色只表达状态。禁止把危险色当普通按钮填充。',
            'Indigo owns primary flow and focus; semantic colors are for status only. Do not fill ordinary actions with danger red.'
          )}
        </p>
      </article>
      <article class="principle">
        <h3>{t('4. 对比可预测', '4. Predictable Contrast')}</h3>
        <p>
          {t(
            '浅色底 + 深色字为默认；输入区白底深字。若某块出现对比异常，视为缺陷而非主题切换。',
            'Default is light surface with dark text; inputs are white-on-dark-text. Unexpected contrast is a bug, not a theme toggle.'
          )}
        </p>
      </article>
    </div>
  </section>

  <section class="demo-grid">
    <section class="mr-card section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">{t('令牌', 'Tokens')}</p>
          <h2>{t('Cursor Meridian 基准', 'Cursor Meridian Baseline')}</h2>
        </div>
      </div>

      <div class="token-grid">
        <div class="token-block">
          <h3>{t('品牌与中性色', 'Brand And Neutrals')}</h3>
          <div class="swatches">
            <div class="swatch-item">
              <span class="swatch" style="background: #3730a3;"></span>
              <div><strong>--mr-primary</strong><span>#3730a3</span></div>
            </div>
            <div class="swatch-item">
              <span class="swatch" style="background: #eef2ff;"></span>
              <div><strong>--mr-primary-soft</strong><span>#eef2ff</span></div>
            </div>
            <div class="swatch-item">
              <span class="swatch" style="background: #0f172a;"></span>
              <div><strong>--mr-text-strong</strong><span>#0f172a</span></div>
            </div>
            <div class="swatch-item">
              <span class="swatch" style="background: #475569;"></span>
              <div><strong>--mr-text</strong><span>#475569</span></div>
            </div>
            <div class="swatch-item">
              <span class="swatch" style="background: #e2e8f0;"></span>
              <div><strong>--mr-border</strong><span>#e2e8f0</span></div>
            </div>
          </div>
        </div>

        <div class="token-block">
          <h3>{t('字体与间距', 'Type And Space')}</h3>
          <ul class="token-list">
            <li><strong>H1</strong> 2.5rem / 40px / 700</li>
            <li><strong>H2</strong> 1.75rem / 28px / 700</li>
            <li><strong>Body</strong> 1.125rem / 18px / 500</li>
            <li><strong>Table / control</strong> 1rem / 16px / 500</li>
            <li><strong>Radius</strong> 10px controls · 14px surfaces · pill chips</li>
            <li><strong>Space</strong> 8 / 12 / 16 / 20 / 28 / 36</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="mr-card section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">{t('控件', 'Controls')}</p>
          <h2>{t('按钮、输入与状态', 'Buttons, Inputs, Status')}</h2>
        </div>
      </div>

      <div class="control-stack">
        <div class="control-group">
          <h3>{t('按钮', 'Buttons')}</h3>
          <div class="button-row">
            <button type="button" class="mr-btn mr-btn-primary">{t('保存', 'Save')}</button>
            <button type="button" class="mr-btn mr-btn-secondary">{t('导出', 'Export')}</button>
            <button type="button" class="mr-btn mr-btn-ghost">{t('取消', 'Cancel')}</button>
            <button type="button" class="mr-btn mr-btn-danger">{t('删除', 'Delete')}</button>
          </div>
          <p class="microcopy">
            {t(
              '规则：同一视觉分组仅一个实心主按钮；其余为描边或幽灵。危险操作用描边+红色字，而非大块红底。',
              'Rule: one filled primary per group; others are outlined or ghost. Danger uses outlined red text, not a big red fill.'
            )}
          </p>
        </div>

        <div class="control-group">
          <h3>{t('表单', 'Form Fields')}</h3>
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
              <span>{t('分组', 'Group')}</span>
              <select><option>{t('美国 - 加州', 'US - California')}</option></select>
            </label>
            <label class="field field-span">
              <span>{t('备注', 'Notes')}</span>
              <textarea rows="3">{t('白底、深字、靛青焦点环；禁用态降低对比而非反色。', 'White surface, dark text, indigo focus ring; disabled lowers contrast instead of inverting.')}</textarea>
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
            <span class="status-chip tone-info">{t('已同步', 'Synced')}</span>
          </div>
        </div>
      </div>
    </section>
  </section>

  <section class="mr-card section">
    <div class="section-heading">
      <div>
        <p class="section-kicker">{t('列表示例', 'List Example')}</p>
        <h2>{t('主工作流默认样貌', 'Default Shape For Primary Workflows')}</h2>
      </div>
      <div class="toolbar-actions">
        <button type="button" class="mr-btn mr-btn-secondary">{t('筛选', 'Filter')}</button>
        <button type="button" class="mr-btn mr-btn-primary">{t('新增成员', 'Add Person')}</button>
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
          <span>{t('今日会议 · 38 人', 'Today · 38 people')}</span>
          <span>{t('更新于 14:32', 'Updated 14:32')}</span>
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
                <td>
                  <div class="name-stack">
                    <strong>{row.name}</strong>
                    <span>{t('花名册', 'Roster')}</span>
                  </div>
                </td>
                <td>{row.pinyin}</td>
                <td>{row.group}</td>
                <td><span class={`status-chip tone-${row.statusTone}`}>{t(row.statusZh, row.statusEn)}</span></td>
                <td>
                  <div class="row-actions">
                    <button type="button" class="mr-btn mr-btn-ghost mr-btn-small">{t('详情', 'Details')}</button>
                    <button type="button" class="mr-btn mr-btn-secondary mr-btn-small">{t('编辑', 'Edit')}</button>
                  </div>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <section class="demo-grid">
    <section class="mr-card section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">{t('提醒', 'Alerts')}</p>
          <h2>{t('信息条与卡片', 'Alerts And Cards')}</h2>
        </div>
      </div>

      <div class="alert-stack">
        <div class="inline-alert alert-info">
          <strong>{t('连接正常', 'Connected')}</strong>
          <span>{t('Meeting 与 Main 已连接，可按需同步配置快照。', 'Meeting and Main are connected; push config snapshots when needed.')}</span>
        </div>
        <div class="inline-alert alert-warning">
          <strong>{t('范围外成员', 'Out-of-scope roster')}</strong>
          <span>{t('保持可见，使用柔和提示色，而非整行高饱和背景。', 'Keep visible with soft warning tones instead of saturated row fills.')}</span>
        </div>
      </div>

      <div class="card-grid">
        <article class="mini-card">
          <p class="mini-label">{t('进行中', 'Live')}</p>
          <strong>Sunday CN Group 01</strong>
          <span>{t('标题略加重即可分层，不必堆叠多种主色。', 'Slightly heavier titles create hierarchy without stacking multiple primaries.')}</span>
        </article>
        <article class="mini-card">
          <p class="mini-label">{t('待处理', 'Pending')}</p>
          <strong>5</strong>
          <span>{t('复核、导出与批量任务集中呈现。', 'Review, export, and batch tasks in one glance.')}</span>
        </article>
      </div>
    </section>

    <section class="mr-card section">
      <div class="section-heading">
        <div>
          <p class="section-kicker">{t('落地顺序', 'Rollout Order')}</p>
          <h2>{t('迁移清单（提案版）', 'Migration Checklist (Proposal)')}</h2>
        </div>
      </div>

      <ol class="migration-list">
        <li>
          {t(
            '修正全局基底：锁定浅色工作面，移除依赖系统深浅自动反转的默认样式。',
            'Fix global base: lock a light work surface; remove reliance on automatic light/dark inversion from starter CSS.'
          )}
        </li>
        <li>
          {t(
            '沉淀 Meridian 令牌与基础类（mr-btn、mr-field、mr-card、mr-table）。',
            'Extract Meridian tokens and base classes (mr-btn, mr-field, mr-card, mr-table).'
          )}
        </li>
        <li>
          {t(
            '先统一共用组件（DataTable、SlideOver、ConfirmDialog、ClientSecondaryPage），再扫页面。',
            'Align shared components first (DataTable, SlideOver, ConfirmDialog, ClientSecondaryPage), then pages.'
          )}
        </li>
        <li>
          {t(
            '巡检硬编码：圆角、色值、字号；中文标签优先可读性。',
            'Audit hardcoded radius, hex values, and font sizes; prioritize readability for Chinese labels.'
          )}
        </li>
      </ol>
    </section>
  </section>
</main>

<style>
  :global(.page-content > .meridian-demo) {
    --mr-bg: #f4f6fb;
    --mr-surface: #ffffff;
    --mr-surface-muted: #f8fafc;
    --mr-border: #e2e8f0;
    --mr-border-strong: #cbd5e1;
    --mr-text-strong: #0f172a;
    --mr-text: #475569;
    --mr-text-soft: #64748b;
    --mr-primary: #3730a3;
    --mr-primary-hover: #312e81;
    --mr-primary-soft: #eef2ff;
    --mr-success: #047857;
    --mr-success-soft: #ecfdf5;
    --mr-warning: #b45309;
    --mr-warning-soft: #fffbeb;
    --mr-danger: #b91c1c;
    --mr-danger-soft: #fef2f2;
    --mr-info: #1d4ed8;
    --mr-info-soft: #eff6ff;
    --mr-shadow: 0 12px 28px rgba(15, 23, 42, 0.07);
    --mr-radius-control: 10px;
    --mr-radius-surface: 14px;
    --mr-space-4: 1.5rem;
    --mr-space-5: 2rem;
    font-family: 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif;
    font-size: 1.125rem;
    line-height: 1.65;
    color: var(--mr-text-strong);
  }

  .meridian-demo {
    display: grid;
    gap: var(--mr-space-4);
  }

  .hero,
  .mr-card {
    background: var(--mr-surface);
    border: 1px solid var(--mr-border);
    border-radius: var(--mr-radius-surface);
    box-shadow: var(--mr-shadow);
  }

  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1.65fr) minmax(280px, 0.95fr);
    gap: var(--mr-space-4);
    padding: var(--mr-space-5);
    background: linear-gradient(165deg, rgba(55, 48, 163, 0.07), rgba(55, 48, 163, 0)), var(--mr-surface);
  }

  .eyebrow,
  .section-kicker,
  .mini-label,
  .hero-stat-label {
    margin: 0 0 0.5rem;
    font-size: 0.8125rem;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--mr-text-soft);
  }

  h1,
  h2,
  h3,
  p {
    margin: 0;
  }

  .hero h1 {
    max-width: 14ch;
    font-size: 2.5rem;
    line-height: 1.06;
    font-weight: 700;
    letter-spacing: -0.035em;
  }

  .lede {
    margin-top: 1.1rem;
    max-width: 62ch;
    font-size: 1.125rem;
    line-height: 1.75;
    color: var(--mr-text);
  }

  .hero-actions,
  .button-row,
  .chip-row,
  .toolbar-actions,
  .row-actions,
  .filter-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .hero-actions {
    margin-top: 1.5rem;
  }

  .hero-panel {
    display: grid;
    gap: 1rem;
    align-content: start;
  }

  .hero-stat-card,
  .mini-card {
    padding: 1.25rem;
    background: var(--mr-surface-muted);
    border: 1px solid var(--mr-border);
    border-radius: var(--mr-radius-control);
  }

  .hero-stat-card strong,
  .mini-card strong {
    display: block;
    font-size: 1.5rem;
    line-height: 1.2;
  }

  .section {
    padding: var(--mr-space-4);
  }

  .section-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1.25rem;
  }

  .section-heading h2 {
    font-size: 1.75rem;
    line-height: 1.2;
    font-weight: 700;
    letter-spacing: -0.02em;
  }

  .principles-grid,
  .token-grid,
  .demo-grid,
  .card-grid,
  .form-grid {
    display: grid;
    gap: 1rem;
  }

  .principles-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .token-grid,
  .demo-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .field-span {
    grid-column: 1 / -1;
  }

  .principle,
  .token-block,
  .control-group {
    padding: 1.25rem;
    background: var(--mr-surface-muted);
    border: 1px solid var(--mr-border);
    border-radius: var(--mr-radius-control);
  }

  .principle h3,
  .token-block h3,
  .control-group h3 {
    margin-bottom: 0.75rem;
    font-size: 1.1875rem;
    line-height: 1.3;
  }

  .principle p,
  .token-list,
  .microcopy,
  .mini-card span,
  .migration-list li {
    font-size: 1.0625rem;
    line-height: 1.7;
    color: var(--mr-text);
  }

  .swatches {
    display: grid;
    gap: 0.75rem;
  }

  .swatch-item {
    display: flex;
    gap: 0.75rem;
    align-items: center;
  }

  .swatch {
    width: 2rem;
    height: 2rem;
    border-radius: 999px;
    border: 1px solid rgba(15, 23, 42, 0.08);
    flex-shrink: 0;
  }

  .swatch-item strong,
  .swatch-item span {
    display: block;
  }

  .swatch-item span {
    font-size: 0.9375rem;
    color: var(--mr-text-soft);
  }

  .token-list,
  .migration-list {
    padding-left: 1.2rem;
    margin: 0;
  }

  .control-stack,
  .alert-stack {
    display: grid;
    gap: 1rem;
  }

  .mr-btn,
  .filter-chip {
    min-height: 3rem;
    padding: 0.65rem 1.1rem;
    border-radius: var(--mr-radius-control);
    border: 1px solid transparent;
    font: inherit;
    font-size: 1rem;
    font-weight: 600;
    line-height: 1.2;
    cursor: pointer;
  }

  .mr-btn-primary {
    background: var(--mr-primary);
    border-color: var(--mr-primary);
    color: #ffffff;
  }

  .mr-btn-primary:hover {
    background: var(--mr-primary-hover);
    border-color: var(--mr-primary-hover);
  }

  .mr-btn-secondary {
    background: #ffffff;
    border-color: var(--mr-border-strong);
    color: var(--mr-text-strong);
  }

  .mr-btn-secondary:hover,
  .filter-chip:hover {
    background: #f8fafc;
    border-color: var(--mr-primary);
    color: var(--mr-text-strong);
  }

  .mr-btn-ghost {
    background: transparent;
    border-color: transparent;
    color: var(--mr-text);
  }

  .mr-btn-ghost:hover {
    background: #f1f5f9;
  }

  .mr-btn-danger {
    background: #ffffff;
    color: var(--mr-danger);
    border-color: rgba(185, 28, 28, 0.35);
  }

  .mr-btn-danger:hover {
    background: var(--mr-danger-soft);
    border-color: var(--mr-danger);
  }

  .mr-btn-small {
    min-height: 2.5rem;
    padding: 0.45rem 0.85rem;
    font-size: 0.9375rem;
  }

  .field {
    display: grid;
    gap: 0.5rem;
  }

  .field span {
    font-size: 1rem;
    font-weight: 600;
    color: var(--mr-text-strong);
  }

  .field input,
  .field select,
  .field textarea {
    width: 100%;
    padding: 0.85rem 0.95rem;
    border: 1px solid var(--mr-border-strong);
    border-radius: var(--mr-radius-control);
    background: #ffffff;
    color: var(--mr-text-strong);
    font: inherit;
    font-size: 1rem;
    line-height: 1.5;
    box-sizing: border-box;
  }

  .field input:focus,
  .field select:focus,
  .field textarea:focus {
    outline: none;
    border-color: var(--mr-primary);
    box-shadow: 0 0 0 3px rgba(55, 48, 163, 0.2);
  }

  .status-chip {
    display: inline-flex;
    align-items: center;
    min-height: 2.125rem;
    padding: 0.35rem 0.85rem;
    border: 1px solid transparent;
    border-radius: 999px;
    font-size: 0.9375rem;
    font-weight: 700;
    line-height: 1.1;
  }

  .tone-success {
    background: var(--mr-success-soft);
    color: var(--mr-success);
    border-color: rgba(4, 120, 87, 0.2);
  }

  .tone-warning {
    background: var(--mr-warning-soft);
    color: var(--mr-warning);
    border-color: rgba(180, 83, 9, 0.22);
  }

  .tone-danger {
    background: var(--mr-danger-soft);
    color: var(--mr-danger);
    border-color: rgba(185, 28, 28, 0.2);
  }

  .tone-neutral {
    background: #f1f5f9;
    color: var(--mr-text);
    border-color: rgba(71, 85, 105, 0.12);
  }

  .tone-info {
    background: var(--mr-info-soft);
    color: var(--mr-info);
    border-color: rgba(29, 78, 216, 0.18);
  }

  .list-shell {
    border: 1px solid var(--mr-border);
    border-radius: var(--mr-radius-control);
    overflow: hidden;
    background: var(--mr-surface-muted);
  }

  .list-top {
    display: grid;
    gap: 1rem;
    padding: 1rem;
    border-bottom: 1px solid var(--mr-border);
    background: #ffffff;
  }

  .filter-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: #ffffff;
    border-color: var(--mr-border);
    color: var(--mr-text);
  }

  .active-filter {
    background: var(--mr-primary-soft);
    color: var(--mr-primary);
    border-color: rgba(55, 48, 163, 0.35);
  }

  .chip-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.5rem;
    height: 1.5rem;
    padding: 0 0.35rem;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.06);
    font-size: 0.875rem;
    font-weight: 700;
  }

  .meta-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    font-size: 0.9375rem;
    color: var(--mr-text-soft);
  }

  .table-wrap {
    overflow-x: auto;
    background: #ffffff;
  }

  table {
    width: 100%;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 1rem 1.05rem;
    border-bottom: 1px solid var(--mr-border);
    text-align: left;
    vertical-align: middle;
    font-size: 1rem;
  }

  th {
    background: #f8fafc;
    color: var(--mr-text-strong);
    font-size: 0.9375rem;
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  tbody tr:hover {
    background: #fafbff;
  }

  .name-stack {
    display: grid;
    gap: 0.15rem;
  }

  .name-stack strong {
    font-size: 1.0625rem;
    line-height: 1.3;
  }

  .name-stack span {
    font-size: 0.9375rem;
    color: var(--mr-text-soft);
  }

  .inline-alert {
    display: grid;
    gap: 0.4rem;
    padding: 1rem 1.15rem;
    border: 1px solid transparent;
    border-radius: var(--mr-radius-control);
  }

  .inline-alert strong {
    font-size: 1.0625rem;
    line-height: 1.3;
  }

  .inline-alert span {
    font-size: 1rem;
    line-height: 1.65;
    color: var(--mr-text);
  }

  .alert-info {
    background: var(--mr-info-soft);
    border-color: rgba(29, 78, 216, 0.2);
  }

  .alert-warning {
    background: var(--mr-warning-soft);
    border-color: rgba(180, 83, 9, 0.22);
  }

  .mini-card {
    display: grid;
    gap: 0.45rem;
  }

  @media (max-width: 960px) {
    .hero,
    .token-grid,
    .demo-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 720px) {
    .hero,
    .section {
      padding: 1rem;
    }

    .hero h1 {
      font-size: 2rem;
      max-width: none;
    }

    .principles-grid,
    .form-grid,
    .card-grid {
      grid-template-columns: 1fr;
    }

    .section-heading {
      flex-direction: column;
      align-items: stretch;
    }
  }
</style>
