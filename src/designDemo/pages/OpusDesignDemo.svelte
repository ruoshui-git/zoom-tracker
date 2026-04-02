<!--
  Opus Design System Demo
  Zoom Tracker App
  Authored by: Claude Opus
  Created: 2026-03-29

  Design philosophy: "Calm Authority"
  - Large, confident typography (18px body, generous headings)
  - Restrained color palette: deep navy primary, warm neutrals
  - Generous whitespace — let elements breathe
  - Consistent 10px radius throughout (not too sharp, not too soft)
  - Subtle depth via soft shadows instead of hard borders
  - No decorative animation; only purposeful micro-transitions
  - Chinese text gets extra line-height for readability

  See ../docs/Opus-DESIGN_SYSTEM_GUIDE.md for the complete guide.
-->

<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n-core';
  import Tooltip from '../../components/common/Tooltip.svelte';

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let sampleInput = $state('');
  let sampleSelect = $state('option1');
  let sampleChecked = $state(true);
  let sampleDisabledChecked = $state(false);
  let tabActive = $state('tab1');
  let chipSelected = $state<string[]>(['present', 'late']);

  // Collapsible filter groups
  let filterSectionOpen = $state(true);
  let filterGroupStatus = $state<'expanded' | 'collapsed'>('expanded');
  let filterGroupGroups = $state<'expanded' | 'collapsed'>('collapsed');
  let filterGroupExpected = $state<'expanded' | 'collapsed'>('expanded');

  // Download bar
  let downloadBarExpanded = $state(true);

  // Name search filter
  let filterNameSearch = $state('');

  const sampleStatuses = [
    { id: 'present', label: '在场', labelEn: 'Present' },
    { id: 'late', label: '迟到', labelEn: 'Late' },
    { id: 'left-early', label: '早退', labelEn: 'Left Early' },
    { id: 'missing', label: '缺席', labelEn: 'Absent' },
    { id: 'returned', label: '返回', labelEn: 'Returned' },
  ];

  const sampleTableData = [
    { id: 1, name: '张三', pinyin: 'Zhāng Sān', status: 'present', group: '美国 - 加州', active: true },
    { id: 2, name: '李四', pinyin: 'Lǐ Sì', status: 'late', group: '中国 - 北京', active: true },
    { id: 3, name: '王五', pinyin: 'Wáng Wǔ', status: 'left-early', group: '欧洲 - 伦敦', active: false },
    { id: 4, name: '赵六', pinyin: 'Zhào Liù', status: 'missing', group: '美国 - 加州', active: true },
    { id: 5, name: '孙七', pinyin: 'Sūn Qī', status: 'returned', group: '中国 - 上海', active: true },
  ];

  function statusMeta(status: string) {
    const map: Record<string, { label: string; cls: string; dotColor: string }> = {
      'present': { label: t('在场', 'Present'), cls: 'badge-success', dotColor: 'var(--haven-success)' },
      'late': { label: t('迟到', 'Late'), cls: 'badge-warning', dotColor: 'var(--haven-warning)' },
      'left-early': { label: t('早退', 'Left Early'), cls: 'badge-danger', dotColor: 'var(--haven-danger)' },
      'missing': { label: t('缺席', 'Absent'), cls: 'badge-neutral', dotColor: 'var(--haven-text-muted)' },
      'returned': { label: t('返回', 'Returned'), cls: 'badge-info', dotColor: 'var(--haven-info)' },
    };
    return map[status] ?? { label: status, cls: 'badge-neutral', dotColor: 'var(--haven-text-muted)' };
  }

  function compactStatus(status: string) {
    const map: Record<string, { label: string; dotColor: string }> = {
      'present': { label: t('在场', 'Present'), dotColor: 'var(--haven-success)' },
      'late': { label: t('迟到', 'Late'), dotColor: 'var(--haven-warning)' },
      'left': { label: t('早退', 'Left Early'), dotColor: 'var(--haven-danger)' },
      'missing': { label: t('缺', 'A'), dotColor: 'var(--haven-text-muted)' },
      'returned': { label: t('返回', 'Returned'), dotColor: 'var(--haven-info)' },
    };
    return map[status] ?? { label: status, dotColor: 'var(--haven-text-muted)' };
  }

  function toggleChip(id: string) {
    if (chipSelected.includes(id)) {
      chipSelected = chipSelected.filter(c => c !== id);
    } else {
      chipSelected = [...chipSelected, id];
    }
  }
</script>

<div class="opus-demo">
  <!-- ===== HERO ===== -->
  <header class="hero">
    <div class="hero-inner">
      <h1>Opus {t('设计系统', 'Design System')}</h1>
      <p class="hero-sub">{t(
        '沉稳、权威、温暖 —— 为长时间会议操作设计的视觉语言',
        'Calm Authority — a visual language designed for long meeting operations'
      )}</p>
      <span class="hero-badge">Claude Opus v1.0</span>
    </div>
  </header>

  <!-- ===== DESIGN PRINCIPLES ===== -->
  <section class="section">
    <h2>{t('设计原则', 'Design Principles')}</h2>
    <div class="principles">
      <div class="principle-card">
        <span class="principle-num">01</span>
        <h3>{t('大字体，自信排版', 'Large Type, Confident Layout')}</h3>
        <p>{t('18px 正文基准，中文内容额外行高。标题层次分明，一目了然。', '18px body baseline, extra line-height for CJK. Clear heading hierarchy at a glance.')}</p>
      </div>
      <div class="principle-card">
        <span class="principle-num">02</span>
        <h3>{t('克制用色', 'Restrained Palette')}</h3>
        <p>{t('深海蓝主色搭配温暖中性色。语义色仅在需要时出现，不喧宾夺主。', 'Deep navy primary with warm neutrals. Semantic colors appear only when needed.')}</p>
      </div>
      <div class="principle-card">
        <span class="principle-num">03</span>
        <h3>{t('呼吸空间', 'Room to Breathe')}</h3>
        <p>{t('宽松的留白让界面不拥挤。柔和阴影代替硬边框带来层次感。', 'Generous whitespace keeps the UI uncluttered. Soft shadows replace hard borders for depth.')}</p>
      </div>
      <div class="principle-card">
        <span class="principle-num">04</span>
        <h3>{t('统一圆角', 'Unified Radius')}</h3>
        <p>{t('所有交互控件统一 10px 圆角，容器 14px，药丸形状用于标签。', '10px for interactive controls, 14px for containers, pill shape for tags.')}</p>
      </div>
    </div>
  </section>

  <!-- ===== COLOR PALETTE ===== -->
  <section class="section">
    <h2>{t('色彩系统', 'Color System')}</h2>

    <h3>{t('主色', 'Primary')}</h3>
    <div class="color-row">
      <div class="color-swatch" style="background: #1e3a5f;">
        <span class="swatch-label">#1e3a5f</span>
        <span class="swatch-name">Primary</span>
      </div>
      <div class="color-swatch" style="background: #274b78;">
        <span class="swatch-label">#274b78</span>
        <span class="swatch-name">Primary Hover</span>
      </div>
      <div class="color-swatch" style="background: #e8eef6; color: #1e3a5f;">
        <span class="swatch-label">#e8eef6</span>
        <span class="swatch-name">Primary Tint</span>
      </div>
      <div class="color-swatch" style="background: #f4f7fb; color: #1e3a5f;">
        <span class="swatch-label">#f4f7fb</span>
        <span class="swatch-name">Primary Wash</span>
      </div>
    </div>

    <h3>{t('语义色', 'Semantic')}</h3>
    <div class="color-row">
      <div class="color-swatch" style="background: #15803d;">
        <span class="swatch-label">#15803d</span>
        <span class="swatch-name">Success</span>
      </div>
      <div class="color-swatch" style="background: #b45309;">
        <span class="swatch-label">#b45309</span>
        <span class="swatch-name">Warning</span>
      </div>
      <div class="color-swatch" style="background: #b91c1c;">
        <span class="swatch-label">#b91c1c</span>
        <span class="swatch-name">Danger</span>
      </div>
      <div class="color-swatch" style="background: #0369a1;">
        <span class="swatch-label">#0369a1</span>
        <span class="swatch-name">Info</span>
      </div>
    </div>

    <h3>{t('中性色（温暖）', 'Neutrals (Warm)')}</h3>
    <div class="color-row">
      <div class="color-swatch" style="background: #1a1a2e;">
        <span class="swatch-label">#1a1a2e</span>
        <span class="swatch-name">Text Primary</span>
      </div>
      <div class="color-swatch" style="background: #3d3d56;">
        <span class="swatch-label">#3d3d56</span>
        <span class="swatch-name">Text Secondary</span>
      </div>
      <div class="color-swatch" style="background: #6b7194;">
        <span class="swatch-label">#6b7194</span>
        <span class="swatch-name">Text Muted</span>
      </div>
      <div class="color-swatch" style="background: #e2e4ec; color: #1a1a2e;">
        <span class="swatch-label">#e2e4ec</span>
        <span class="swatch-name">Border</span>
      </div>
      <div class="color-swatch" style="background: #f5f5f9; color: #1a1a2e;">
        <span class="swatch-label">#f5f5f9</span>
        <span class="swatch-name">Surface</span>
      </div>
      <div class="color-swatch" style="background: #ffffff; color: #1a1a2e; border: 1px solid #e2e4ec;">
        <span class="swatch-label">#ffffff</span>
        <span class="swatch-name">Background</span>
      </div>
    </div>
  </section>

  <!-- ===== TYPOGRAPHY ===== -->
  <section class="section">
    <h2>{t('排版', 'Typography')}</h2>
    <div class="type-specimens">
      <div class="type-row">
        <span class="type-meta">H1 · 36px / 700</span>
        <span class="type-sample type-h1">{t('会议考勤跟踪', 'Meeting Attendance Tracker')}</span>
      </div>
      <div class="type-row">
        <span class="type-meta">H2 · 26px / 600</span>
        <span class="type-sample type-h2">{t('花名册管理', 'Roster Management')}</span>
      </div>
      <div class="type-row">
        <span class="type-meta">H3 · 20px / 600</span>
        <span class="type-sample type-h3">{t('配置导入', 'Config Import')}</span>
      </div>
      <div class="type-row">
        <span class="type-meta">Body · 18px / 400</span>
        <span class="type-sample type-body">{t('正文文字，用于描述和说明。中文需要更多行高以保持阅读舒适度。', 'Body text, used for descriptions and instructions. CJK requires extra line-height.')}</span>
      </div>
      <div class="type-row">
        <span class="type-meta">Body Small · 16px / 400</span>
        <span class="type-sample type-body-sm">{t('辅助文字和表格内容使用此尺寸。', 'Secondary text and table content uses this size.')}</span>
      </div>
      <div class="type-row">
        <span class="type-meta">Caption · 13px / 500</span>
        <span class="type-sample type-caption">{t('标签与元信息', 'Labels & metadata')}</span>
      </div>
    </div>
  </section>

  <!-- ===== BUTTONS ===== -->
  <section class="section">
    <h2>{t('按钮', 'Buttons')}</h2>

    <h3>{t('主要按钮', 'Primary Buttons')}</h3>
    <div class="button-row">
      <button class="btn btn-primary">{t('保存更改', 'Save Changes')}</button>
      <button class="btn btn-primary" disabled>{t('保存更改', 'Save Changes')}</button>
    </div>

    <h3>{t('次要按钮', 'Secondary Buttons')}</h3>
    <div class="button-row">
      <button class="btn btn-secondary">{t('取消', 'Cancel')}</button>
      <button class="btn btn-secondary" disabled>{t('取消', 'Cancel')}</button>
    </div>

    <h3>{t('危险按钮', 'Danger Buttons')}</h3>
    <div class="button-row">
      <button class="btn btn-danger">{t('删除', 'Delete')}</button>
      <button class="btn btn-danger-outline">{t('删除', 'Delete')}</button>
    </div>

    <h3>{t('成功按钮', 'Success Buttons')}</h3>
    <div class="button-row">
      <button class="btn btn-success">{t('新增人员', 'Add Person')}</button>
      <button class="btn btn-success-outline">{t('导出', 'Export')}</button>
    </div>

    <h3>{t('幽灵按钮（Ghost）', 'Ghost Buttons')}</h3>
    <div class="button-row">
      <button class="btn btn-ghost">{t('更多选项', 'More Options')}</button>
      <button class="btn btn-ghost" disabled>{t('更多选项', 'More Options')}</button>
    </div>

    <h3>{t('图标按钮', 'Icon Buttons')}</h3>
    <div class="button-row">
      <Tooltip content="Close">
        <button class="btn btn-icon">✕</button>
      </Tooltip>
      <Tooltip content="Menu">
        <button class="btn btn-icon">☰</button>
      </Tooltip>
      <Tooltip content="Refresh">
        <button class="btn btn-icon">↻</button>
      </Tooltip>
    </div>

    <h3>{t('按钮尺寸', 'Button Sizes')}</h3>
    <div class="button-row">
      <button class="btn btn-primary btn-sm">{t('小', 'Small')}</button>
      <button class="btn btn-primary">{t('默认', 'Default')}</button>
      <button class="btn btn-primary btn-lg">{t('大', 'Large')}</button>
    </div>
  </section>

  <!-- ===== FORM ELEMENTS ===== -->
  <section class="section">
    <h2>{t('表单元素', 'Form Elements')}</h2>

    <div class="form-grid">
      <div class="form-field">
        <label for="demo-name">{t('姓名', 'Name')}</label>
        <input id="demo-name" type="text" bind:value={sampleInput} placeholder={t('请输入姓名', 'Enter name')} />
      </div>

      <div class="form-field">
        <label for="demo-name-err">{t('姓名（错误状态）', 'Name (Error State)')}</label>
        <input id="demo-name-err" type="text" class="input-error" value="重复名称" />
        <span class="field-error">{t('该名称已存在于花名册中', 'This name already exists in the roster')}</span>
      </div>

      <div class="form-field">
        <label for="demo-select">{t('分组', 'Group')}</label>
        <select id="demo-select" bind:value={sampleSelect}>
          <option value="option1">{t('美国 - 加州', 'USA - California')}</option>
          <option value="option2">{t('中国 - 北京', 'China - Beijing')}</option>
          <option value="option3">{t('欧洲 - 伦敦', 'Europe - London')}</option>
        </select>
      </div>

      <div class="form-field">
        <label for="demo-disabled">{t('拼音（禁用）', 'Pinyin (Disabled)')}</label>
        <input id="demo-disabled" type="text" disabled value="Zhāng Sān" />
      </div>

      <div class="form-field form-field-wide">
        <label for="demo-textarea">{t('备注', 'Notes')}</label>
        <textarea id="demo-textarea" rows="3" placeholder={t('可选备注...', 'Optional notes...')}></textarea>
      </div>

      <div class="form-field">
        <label class="checkbox-label">
          <input type="checkbox" bind:checked={sampleChecked} />
          <span>{t('启用', 'Active')}</span>
        </label>
      </div>

      <div class="form-field">
        <label class="checkbox-label">
          <input type="checkbox" bind:checked={sampleDisabledChecked} disabled />
          <span>{t('禁用复选框', 'Disabled Checkbox')}</span>
        </label>
      </div>
    </div>

    <h3>{t('表单错误汇总', 'Form Error Summary')}</h3>
    <div class="form-error-box">
      <strong>{t('请修正以下问题：', 'Please fix the following:')}</strong>
      <ul>
        <li>{t('姓名不能为空', 'Name is required')}</li>
        <li>{t('分组不能为空', 'Group is required')}</li>
      </ul>
    </div>
  </section>

  <!-- ===== STATUS BADGES ===== -->
  <section class="section">
    <h2>{t('状态标签', 'Status Badges')}</h2>
    <div class="badge-row">
      <span class="badge badge-success">{t('在场', 'Present')}</span>
      <span class="badge badge-warning">{t('迟到', 'Late')}</span>
      <span class="badge badge-danger">{t('早退', 'Left Early')}</span>
      <span class="badge badge-neutral">{t('缺席', 'Absent')}</span>
      <span class="badge badge-info">{t('返回', 'Returned')}</span>
    </div>

    <h3>{t('带图标的标签', 'Badges with Icons')}</h3>
    <div class="badge-row">
      <span class="badge badge-success">● {t('在线', 'Online')}</span>
      <span class="badge badge-danger">● {t('离线', 'Offline')}</span>
      <span class="badge badge-warning">⚠ {t('警告', 'Warning')}</span>
    </div>
  </section>

  <!-- ===== CHIPS / FILTERS ===== -->
  <section class="section">
    <h2>{t('筛选标签（Chips）', 'Filter Chips')}</h2>
    <div class="chip-row">
      {#each sampleStatuses as st}
        <button
          class="chip"
          class:chip-active={chipSelected.includes(st.id)}
          onclick={() => toggleChip(st.id)}
        >
          {t(st.label, st.labelEn)}
        </button>
      {/each}
    </div>
  </section>

  <!-- ===== TABS ===== -->
  <section class="section">
    <h2>{t('标签页', 'Tabs')}</h2>
    <div class="tab-bar">
      <button class="tab" class:tab-active={tabActive === 'tab1'} onclick={() => tabActive = 'tab1'}>{t('考勤状态', 'Attendance')}</button>
      <button class="tab" class:tab-active={tabActive === 'tab2'} onclick={() => tabActive = 'tab2'}>{t('手动签到', 'Manual Check-in')}</button>
      <button class="tab" class:tab-active={tabActive === 'tab3'} onclick={() => tabActive = 'tab3'}>{t('进出记录', 'Entry/Exit Log')}</button>
    </div>
    <div class="tab-content">
      {#if tabActive === 'tab1'}
        <p>{t('考勤状态面板内容区域', 'Attendance status panel content area')}</p>
      {:else if tabActive === 'tab2'}
        <p>{t('手动签到面板内容区域', 'Manual check-in panel content area')}</p>
      {:else}
        <p>{t('进出记录面板内容区域', 'Entry/exit log panel content area')}</p>
      {/if}
    </div>
  </section>

  <!-- ===== TABLE ===== -->
  <section class="section">
    <h2>{t('数据表格', 'Data Table')}</h2>

    <div class="table-toolbar">
      <div class="table-toolbar-left">
        <input type="text" class="table-search" placeholder={t('搜索姓名或拼音...', 'Search name or pinyin...')} />
      </div>
      <div class="table-toolbar-right">
        <button class="btn btn-primary btn-sm">+ {t('新增', 'Add')}</button>
        <button class="btn btn-secondary btn-sm">{t('导入', 'Import')}</button>
        <button class="btn btn-secondary btn-sm">{t('导出', 'Export')}</button>
      </div>
    </div>

    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th class="th-checkbox"><input type="checkbox" /></th>
            <th>ID</th>
            <th>{t('姓名', 'Name')}</th>
            <th>{t('拼音', 'Pinyin')}</th>
            <th>{t('状态', 'Status')}</th>
            <th>{t('分组', 'Group')}</th>
            <th>{t('启用', 'Active')}</th>
          </tr>
        </thead>
        <tbody>
          {#each sampleTableData as row}
            {@const st = statusMeta(row.status)}
            <tr>
              <td class="td-checkbox"><input type="checkbox" /></td>
              <td>{row.id}</td>
              <td class="td-name">{row.name}</td>
              <td>{row.pinyin}</td>
              <td><span class="status-chip"><span class="status-dot" style="background: {st.dotColor};"></span>{st.label}</span></td>
              <td>{row.group}</td>
              <td>
                <span class="bool-dot" class:bool-dot-on={row.active} class:bool-dot-off={!row.active}></span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- ===== CARDS ===== -->
  <section class="section">
    <h2>{t('卡片', 'Cards')}</h2>

    <h3>{t('统计卡片', 'Summary Cards')}</h3>
    <div class="summary-cards">
      <div class="summary-card summary-card-success">
        <span class="summary-value">18</span>
        <span class="summary-label">{t('在场', 'Present')}</span>
      </div>
      <div class="summary-card summary-card-warning">
        <span class="summary-value">3</span>
        <span class="summary-label">{t('迟到', 'Late')}</span>
      </div>
      <div class="summary-card summary-card-danger">
        <span class="summary-value">1</span>
        <span class="summary-label">{t('早退', 'Left Early')}</span>
      </div>
      <div class="summary-card summary-card-neutral">
        <span class="summary-value">4</span>
        <span class="summary-label">{t('缺席', 'Absent')}</span>
      </div>
    </div>

    <h3>{t('信息卡片', 'Info Cards')}</h3>
    <div class="info-cards">
      <div class="info-card">
        <h4>{t('会议主题', 'Meeting Topic')}</h4>
        <p>{t('周六团契聚会 2026年3月29日', 'Saturday Fellowship 2026-03-29')}</p>
      </div>
      <div class="info-card">
        <h4>{t('会议配置', 'Meeting Profile')}</h4>
        <p>{t('默认 - 全部成员', 'Default - All Members')}</p>
      </div>
    </div>
  </section>

  <!-- ===== ACTION PILLS ===== -->
  <section class="section">
    <h2>{t('操作标记（Import Preview）', 'Action Pills (Import Preview)')}</h2>
    <div class="badge-row">
      <span class="action-pill action-pill-add">{t('新增', 'Add')}</span>
      <span class="action-pill action-pill-update">{t('更新', 'Update')}</span>
      <span class="action-pill action-pill-delete">{t('删除', 'Delete')}</span>
      <span class="action-pill action-pill-reject">{t('拒绝', 'Reject')}</span>
      <span class="action-pill action-pill-skip">{t('跳过', 'Skip')}</span>
    </div>
  </section>

  <!-- ===== TOAST NOTIFICATIONS ===== -->
  <section class="section">
    <h2>{t('通知', 'Notifications / Toast')}</h2>
    <div class="toast-demos">
      <div class="toast-demo toast-demo-success">
        <div class="toast-icon">✓</div>
        <div class="toast-body">
          <strong>{t('导入成功', 'Import Successful')}</strong>
          <p>{t('已导入 12 条记录', '12 records imported')}</p>
        </div>
      </div>
      <div class="toast-demo toast-demo-error">
        <div class="toast-icon">✕</div>
        <div class="toast-body">
          <strong>{t('导入失败', 'Import Failed')}</strong>
          <p>{t('发现 2 个重复名称', '2 duplicate names found')}</p>
        </div>
      </div>
      <div class="toast-demo toast-demo-warning">
        <div class="toast-icon">⚠</div>
        <div class="toast-body">
          <strong>{t('注意', 'Warning')}</strong>
          <p>{t('此操作不可撤销', 'This action cannot be undone')}</p>
        </div>
      </div>
      <div class="toast-demo toast-demo-info">
        <div class="toast-icon">ℹ</div>
        <div class="toast-body">
          <strong>{t('同步中', 'Syncing')}</strong>
          <p>{t('正在将配置推送到会议端...', 'Pushing config to Meeting client...')}</p>
        </div>
      </div>
    </div>
  </section>

  <!-- ===== DIALOG ===== -->
  <section class="section">
    <h2>{t('确认对话框', 'Confirm Dialog')}</h2>
    <div class="dialog-preview">
      <div class="dialog-card">
        <h3>{t('确认删除', 'Confirm Deletion')}</h3>
        <p>{t('确定要删除选中的 3 条记录吗？此操作不可撤销。', 'Are you sure you want to delete 3 selected records? This action cannot be undone.')}</p>
        <div class="dialog-actions">
          <button class="btn btn-secondary">{t('取消', 'Cancel')}</button>
          <button class="btn btn-danger">{t('删除', 'Delete')}</button>
        </div>
      </div>
    </div>
  </section>

  <!-- ===== SLIDE-OVER PANEL ===== -->
  <section class="section">
    <h2>{t('侧滑面板', 'Slide-Over Panel')}</h2>
    <div class="panel-preview">
      <div class="panel-mock">
        <div class="panel-header-mock">
          <h3>{t('编辑人员信息', 'Edit Person')}</h3>
          <button class="btn btn-icon btn-icon-sm">✕</button>
        </div>
        <div class="panel-body-mock">
          <div class="form-field">
            <label for="panel-name">{t('姓名', 'Name')}</label>
            <input id="panel-name" type="text" value="张三" />
          </div>
          <div class="form-field">
            <label for="panel-pinyin">{t('拼音', 'Pinyin')}</label>
            <input id="panel-pinyin" type="text" value="Zhāng Sān" />
          </div>
          <div class="form-field">
            <label for="panel-group">{t('分组', 'Group')}</label>
            <select id="panel-group">
              <option>美国 - 加州</option>
            </select>
          </div>
          <div class="panel-footer-mock">
            <button class="btn btn-secondary">{t('取消', 'Cancel')}</button>
            <button class="btn btn-primary">{t('保存', 'Save')}</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- ===== FORM ACTIONS ===== -->
  <section class="section">
    <h2>{t('表单操作栏', 'Form Actions Bar')}</h2>
    <p class="section-note">{t(
      '统一的表单底部操作栏：删除靠左，取消 + 保存靠右。用于花名册、别名、配置文件编辑面板。',
      'Standardized form action bar: delete on left, cancel + save on right. Used in Roster, Alias, and Profile edit panels.'
    )}</p>

    <h3>{t('编辑模式（含删除）', 'Edit Mode (with Delete)')}</h3>
    <div class="form-actions-demo">
      <div class="form-actions-right">
        <button class="btn btn-primary btn-sm">{t('保存', 'Save')}</button>
        <button class="btn btn-secondary btn-sm">{t('取消', 'Cancel')}</button>
      </div>
      <button class="btn btn-danger btn-sm">{t('删除', 'Delete')}</button>
    </div>

    <h3>{t('新增模式（无删除）', 'Add Mode (no Delete)')}</h3>
    <div class="form-actions-demo">
      <div class="form-actions-right" style="margin-left: auto;">
        <button class="btn btn-secondary btn-sm">{t('取消', 'Cancel')}</button>
        <button class="btn btn-primary btn-sm">{t('新增', 'Add')}</button>
      </div>
    </div>

    <h3>{t('忙碌状态', 'Busy State')}</h3>
    <div class="form-actions-demo">
      <div class="form-actions-right">
        <button class="btn btn-primary btn-sm" disabled style="opacity: 0.45;">{t('保存中...', 'Saving...')}</button>
        <button class="btn btn-secondary btn-sm" disabled style="opacity: 0.45;">{t('取消', 'Cancel')}</button>
      </div>
      <button class="btn btn-danger btn-sm" disabled style="opacity: 0.45;">{t('删除', 'Delete')}</button>
    </div>
  </section>

  <!-- ===== SPACING & RADIUS REFERENCE ===== -->
  <section class="section">
    <h2>{t('间距与圆角', 'Spacing & Radius')}</h2>
    <div class="spacing-demo">
      <div class="spacing-item">
        <div class="spacing-box" style="width:4px; height:32px;"></div>
        <span>4px</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-box" style="width:8px; height:32px;"></div>
        <span>8px</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-box" style="width:12px; height:32px;"></div>
        <span>12px</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-box" style="width:16px; height:32px;"></div>
        <span>16px</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-box" style="width:24px; height:32px;"></div>
        <span>24px</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-box" style="width:32px; height:32px;"></div>
        <span>32px</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-box" style="width:48px; height:32px;"></div>
        <span>48px</span>
      </div>
    </div>

    <h3>{t('圆角示例', 'Radius Examples')}</h3>
    <div class="radius-demo">
      <div class="radius-box" style="border-radius: 6px;">6px<br/><small>{t('小元素', 'Small')}</small></div>
      <div class="radius-box" style="border-radius: 10px;">10px<br/><small>{t('控件', 'Controls')}</small></div>
      <div class="radius-box" style="border-radius: 14px;">14px<br/><small>{t('容器', 'Containers')}</small></div>
      <div class="radius-box" style="border-radius: 9999px;">Pill<br/><small>{t('标签', 'Tags')}</small></div>
    </div>
  </section>

  <!-- ===== SHADOWS ===== -->
  <section class="section">
    <h2>{t('阴影层次', 'Shadow Elevation')}</h2>
    <div class="shadow-demo">
      <div class="shadow-box shadow-sm">
        <span>sm</span>
        <small>0 1px 3px</small>
      </div>
      <div class="shadow-box shadow-md">
        <span>md</span>
        <small>0 4px 12px</small>
      </div>
      <div class="shadow-box shadow-lg">
        <span>lg</span>
        <small>0 12px 32px</small>
      </div>
    </div>
  </section>

  <!-- ===== BULK ACTION BAR ===== -->
  <section class="section">
    <h2>{t('批量操作栏', 'Bulk Action Bar')}</h2>
    <div class="bulk-bar">
      <span class="bulk-count">{t('已选择 3 项', '3 items selected')}</span>
      <div class="bulk-actions">
        <button class="btn btn-danger btn-sm">{t('批量删除', 'Bulk Delete')}</button>
        <button class="btn btn-secondary btn-sm">{t('取消选择', 'Clear Selection')}</button>
      </div>
    </div>
  </section>

  <!-- ===== MEETING SIDEBAR (NARROW WIDTH) ===== -->
  <section class="section">
    <h2>{t('会议端（Zoom 窄屏 WebView）', 'Meeting Client (Zoom Narrow WebView)')}</h2>
    <p class="section-note">{t(
      'Zoom 会议端 AppBar 整体宽度为 347–787px（不是侧栏，而是整个页面）。弹出后可自由调整至 320–1914px。以下演示在受限宽度下的布局表现。',
      'The Zoom Meeting AppBar viewport is 347–787px (the entire page, not a sidebar). When popped out, resizable from 320–1914px. Below shows layout at constrained widths.'
    )}</p>

    <h3>{t('排版比例', 'Typography Scale')}</h3>
    <div class="meeting-spec-card">
      <div class="spec-row">
        <span class="spec-sample" style="font-size: 16px; font-weight: 600;">16px / 600</span>
        <span class="spec-label">{t('标签标题 / 节标题', 'Tab title / Section heading')}</span>
      </div>
      <div class="spec-row">
        <span class="spec-sample" style="font-size: 14px;">14px / 400</span>
        <span class="spec-label">{t('正文 / 表格单元格', 'Body / Table cells')}</span>
      </div>
      <div class="spec-row">
        <span class="spec-sample" style="font-size: 13px; font-weight: 500; color: var(--haven-text-muted);">13px / 500</span>
        <span class="spec-label">{t('标签、筛选标题', 'Labels, filter headings')}</span>
      </div>
      <div class="spec-row">
        <span class="spec-sample" style="font-size: 12px; font-weight: 600; color: var(--haven-text-secondary); text-transform: uppercase; letter-spacing: 0.3px;">12PX / 600</span>
        <span class="spec-label">{t('表头（大写）', 'Table headers (UPPERCASE)')}</span>
      </div>
      <div class="spec-row">
        <span class="spec-sample" style="font-size: 12px; color: var(--haven-text-muted);">12px / 400</span>
        <span class="spec-label">{t('元数据、标签值、药丸', 'Metadata, pill labels')}</span>
      </div>
      <div class="spec-row">
        <span class="spec-sample" style="font-size: 11px; color: var(--haven-text-muted);">11px / 400</span>
        <span class="spec-label">{t('时间戳（最小允许尺寸）', 'Timestamps (minimum allowed)')}</span>
      </div>
    </div>

    <h3>{t('间距比例', 'Spacing Scale')}</h3>
    <div class="meeting-spec-card">
      <div class="spacing-scale-row">
        <div class="spacing-block" style="width: 2px;"></div>
        <span class="spec-value">2px</span>
        <span class="spec-label">{t('行间微距、图标间隙', 'Micro: line spacing, icon gaps')}</span>
      </div>
      <div class="spacing-scale-row">
        <div class="spacing-block" style="width: 4px;"></div>
        <span class="spec-value">4px</span>
        <span class="spec-label">{t('紧凑：输入内边距、按钮纵向', 'Tight: input padding, button vertical')}</span>
      </div>
      <div class="spacing-scale-row">
        <div class="spacing-block" style="width: 6px;"></div>
        <span class="spec-value">6px</span>
        <span class="spec-label">{t('表格单元格内边距（6×6）', 'Table cell padding (6×6)')}</span>
      </div>
      <div class="spacing-scale-row">
        <div class="spacing-block" style="width: 8px;"></div>
        <span class="spec-value">8px</span>
        <span class="spec-label">{t('基础单位：根内边距、节间距', 'Base unit: root padding, section gaps')}</span>
      </div>
      <div class="spacing-scale-row">
        <div class="spacing-block" style="width: 12px;"></div>
        <span class="spec-value">12px</span>
        <span class="spec-label">{t('宽松：空状态、警告横幅', 'Generous: empty states, warning banners')}</span>
      </div>
    </div>

    <h3>{t('按钮（小号）', 'Buttons (Small)')}</h3>
    <div class="meeting-spec-card">
      <div class="spec-row" style="gap: 12px; flex-wrap: wrap;">
        <button class="meeting-btn-primary">{t('主要', 'Primary')}</button>
        <button class="meeting-btn-secondary">{t('次要', 'Secondary')}</button>
        <button class="meeting-btn-danger-outline">{t('危险', 'Danger')}</button>
        <button class="meeting-btn-ghost">{t('幽灵', 'Ghost')}</button>
        <button class="meeting-btn-icon">↻</button>
        <button class="meeting-btn-primary" disabled>{t('禁用', 'Disabled')}</button>
      </div>
      <p class="spec-note">{t(
        '会议端使用主设计系统的小号按钮: padding 7px 14px, font 14px, border-radius 10px。图标按钮: 28×28 圆形。',
        'Meeting uses main design system Small buttons: padding 7px 14px, font 14px, border-radius 10px. Icon buttons: 28×28 circle.'
      )}</p>
    </div>

    <h3>{t('信息条 & 结果栏', 'Info Strip & Result Bar')}</h3>
    <div class="narrow-frame" style="width: 400px;">
      <div class="narrow-frame-label">400px</div>
      <div class="meeting-info-strip-demo">
        <span class="strip-item"><span class="strip-label">{t('迟到', 'Late')}</span><span class="strip-value">10{t('分', 'min')}</span></span>
        <span class="strip-sep">·</span>
        <span class="strip-item"><span class="strip-label">{t('返回', 'Return')}</span><span class="strip-value">8{t('分', 'min')}</span></span>
        <span class="strip-sep">·</span>
        <span class="strip-item strip-time">{t('开始', 'Start')}: 09:00</span>
      </div>
      <div class="meeting-result-bar-demo">
        <span class="result-count-demo">{t('显示', 'Showing')} <strong>18</strong> / 26</span>
      </div>
    </div>

    <h3>{t('窄屏标签栏（可滚动）', 'Narrow Tab Bar (Scrollable)')}</h3>
    <div class="narrow-frame" style="width: 360px;">
      <div class="narrow-frame-label">360px</div>
      <div class="tab-bar tab-bar-scroll">
        <button class="tab tab-active">{t('考勤状态', 'Status')}</button>
        <button class="tab">{t('手动签到', 'Manual')}</button>
        <button class="tab">{t('进出记录', 'Log')}</button>
        <button class="tab">{t('举手', 'Hands')}</button>
      </div>
    </div>

    <div class="narrow-frame" style="width: 520px; margin-top: 16px;">
      <div class="narrow-frame-label">520px</div>
      <div class="tab-bar tab-bar-scroll">
        <button class="tab tab-active">{t('考勤状态', 'Attendance')}</button>
        <button class="tab">{t('手动签到', 'Manual Check-in')}</button>
        <button class="tab">{t('进出记录', 'Entry/Exit Log')}</button>
        <button class="tab">{t('举手', 'Raise Hand')}</button>
      </div>
    </div>

    <h3>{t('紧凑考勤表格', 'Compact Attendance Table')}</h3>
    <p class="section-note">{t(
      '考勤表使用更紧凑的间距（8px 6px），更小的字体（14px），且列可拖拽调整宽度。状态使用 dot + 文本；位置仅对等待室使用黄色 pill。',
      'Attendance table uses tighter spacing (8px 6px), smaller font (14px), and resizable columns. Status uses dot + label; location uses yellow pill only for waiting room.'
    )}</p>
    <div class="narrow-frame" style="width: 400px;">
      <div class="narrow-frame-label">400px {t('紧凑模式', 'compact mode')}</div>
      <div class="table-wrapper compact-table-wrapper">
        <table class="compact-table">
          <thead>
            <tr>
              <th style="width: 2ch;">#</th>
              <th class="th-resizable">{t('姓名', 'Name')}<span class="resize-handle"></span></th>
              <th class="th-resizable">{t('状态', 'Status')}<span class="resize-handle"></span></th>
              <th class="th-resizable">{t('位置', 'Loc')}<span class="resize-handle"></span></th>
              <th>{t('时间', 'Time')}</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>1</td><td class="td-name">张三</td><td><span class="status-chip status-chip-compact"><span class="status-dot" style="background: {compactStatus('present').dotColor};"></span>{compactStatus('present').label}</span></td><td>{t('会议','Meeting')}</td><td>9:02</td></tr>
            <tr><td>2</td><td class="td-name">李四</td><td><span class="status-chip status-chip-compact"><span class="status-dot" style="background: {compactStatus('late').dotColor};"></span>{compactStatus('late').label}</span></td><td><span class="waiting-room-pill-demo">{t('等候室', 'Waiting Room')}</span></td><td>9:15</td></tr>
            <tr><td>3</td><td class="td-name">王五</td><td><span class="status-chip status-chip-compact"><span class="status-dot" style="background: {compactStatus('left').dotColor};"></span>{compactStatus('left').label}</span></td><td>{t('会议','Meeting')}</td><td>9:02</td></tr>
            <tr class="row-missing"><td>4</td><td class="td-name">赵六</td><td><span class="status-chip status-chip-compact"><span class="status-dot" style="background: {compactStatus('missing').dotColor};"></span>{compactStatus('missing').label}</span></td><td>—</td><td>—</td></tr>
            <tr><td>5</td><td class="td-name">孙七</td><td><span class="status-chip status-chip-compact"><span class="status-dot" style="background: {compactStatus('returned').dotColor};"></span>{compactStatus('returned').label}</span></td><td>{t('会议','Meeting')}</td><td>9:20</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <h3>{t('紧凑筛选标签', 'Compact Filter Chips')}</h3>
    <div class="narrow-frame" style="width: 380px;">
      <div class="narrow-frame-label">380px</div>
      <div class="chip-row chip-row-compact">
        {#each sampleStatuses as st}
          <button
            class="chip chip-compact"
            class:chip-active={chipSelected.includes(st.id)}
            onclick={() => toggleChip(st.id)}
          >
            {t(st.label, st.labelEn)}
          </button>
        {/each}
      </div>
    </div>
  </section>

  <!-- ===== PER-COLUMN FILTERS ===== -->
  <section class="section">
    <h2>{t('DataTable 列筛选', 'DataTable Per-Column Filters')}</h2>
    <p class="section-note">{t(
      '列筛选输入框显示在表头下方的固定行中，随表格横向滚动但纵向固定。',
      'Column filter inputs appear in a sticky row below the header, scrolling horizontally with the table but fixed vertically.'
    )}</p>
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th class="th-checkbox"><input type="checkbox" /></th>
            <th>ID</th>
            <th>{t('姓名', 'Name')}</th>
            <th>{t('拼音', 'Pinyin')}</th>
            <th>{t('分组', 'Group')}</th>
            <th>{t('启用', 'Active')}</th>
          </tr>
          <tr class="filter-header-row">
            <th></th>
            <th><input class="col-filter" placeholder="#" /></th>
            <th><input class="col-filter" placeholder={t('筛选姓名…', 'Filter name…')} /></th>
            <th><input class="col-filter" placeholder={t('筛选拼音…', 'Filter pinyin…')} /></th>
            <th><input class="col-filter" placeholder={t('筛选分组…', 'Filter group…')} /></th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {#each sampleTableData as row}
            <tr>
              <td class="td-checkbox"><input type="checkbox" /></td>
              <td>{row.id}</td>
              <td class="td-name">{row.name}</td>
              <td>{row.pinyin}</td>
              <td>{row.group}</td>
              <td><span class="bool-dot" class:bool-dot-on={row.active} class:bool-dot-off={!row.active}></span></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- ===== DRAGGABLE CHIPS ===== -->
  <section class="section">
    <h2>{t('可拖拽筛选标签', 'Draggable Filter Chips')}</h2>
    <p class="section-note">{t(
      '拖拽手柄（⋮⋮）始终可见；悬停时手柄变色提示可拖拽。Tooltip 延迟 500ms 出现。',
      'Drag handle (⋮⋮) is always visible; highlights on hover. Tooltip appears after 500ms delay.'
    )}</p>
    <div class="chip-row">
      <div class="chip-draggable chip-active">
        <span class="drag-handle">⋮⋮</span>
        <span class="chip-dot" style="background: var(--haven-success);"></span>
        {t('在场', 'Present')} <span class="chip-count">18</span>
      </div>
      <div class="chip-draggable chip-active">
        <span class="drag-handle">⋮⋮</span>
        <span class="chip-dot" style="background: var(--haven-warning);"></span>
        {t('迟到', 'Late')} <span class="chip-count">3</span>
      </div>
      <div class="chip-draggable">
        <span class="drag-handle">⋮⋮</span>
        <span class="chip-dot" style="background: var(--haven-danger);"></span>
        {t('早退', 'Left Early')} <span class="chip-count">1</span>
      </div>
      <div class="chip-draggable chip-active">
        <span class="drag-handle">⋮⋮</span>
        <span class="chip-dot" style="background: var(--haven-text-muted);"></span>
        {t('缺席', 'Absent')} <span class="chip-count">4</span>
      </div>
    </div>
    <p class="section-note" style="margin-top: 12px;">{t(
      '↑ 第三个标签（早退）为未选中状态。拖拽手柄在非激活的 Bypass 模式下隐藏。',
      '↑ Third chip (Left Early) is unselected. Drag handles hidden when filter is in Bypass mode.'
    )}</p>
  </section>

  <!-- ===== CHIP COLLECTION GROUPS ===== -->
  <section class="section">
    <h2>{t('筛选标签组（可排序集合）', 'Filter Chip Groups (Sortable Collections)')}</h2>
    <p class="section-note">{t(
      '每组筛选标签是一个可折叠的集合。组内标签可拖拽排序，组本身也可以拖拽重新排列。每组带有标题栏，包含组名、开关、重置按钮。',
      'Each filter chip group is a collapsible collection. Chips within are drag-sortable, and groups themselves can be reordered. Each group has a header with name, toggle, and reset button.'
    )}</p>

    <h3>{t('标准宽度', 'Standard Width')}</h3>
    <div class="chip-groups">
      <!-- Group 1: Status -->
      <div class="chip-group">
        <div class="chip-group-header">
          <span class="chip-group-drag">⋮⋮</span>
          <span class="chip-group-title">{t('状态', 'Status')}</span>
          <span class="chip-group-count">4/5</span>
          <Tooltip content={t('重置排序', 'Reset order')}>
            <button class="chip-group-reset">↺</button>
          </Tooltip>
          <button class="chip-group-toggle chip-group-toggle-on">{t('启用', 'On')}</button>
        </div>
        <div class="chip-group-body">
          <div class="chip-draggable chip-draggable-sm chip-active">
            <span class="drag-handle">⋮⋮</span>
            <span class="chip-dot" style="background: var(--haven-success);"></span>
            {t('在场', 'Present')} <span class="chip-count">18</span>
          </div>
          <div class="chip-draggable chip-draggable-sm chip-active">
            <span class="drag-handle">⋮⋮</span>
            <span class="chip-dot" style="background: var(--haven-warning);"></span>
            {t('迟到', 'Late')} <span class="chip-count">3</span>
          </div>
          <div class="chip-draggable chip-draggable-sm">
            <span class="drag-handle">⋮⋮</span>
            <span class="chip-dot" style="background: var(--haven-danger);"></span>
            {t('早退', 'Left Early')} <span class="chip-count">1</span>
          </div>
          <div class="chip-draggable chip-draggable-sm chip-active">
            <span class="drag-handle">⋮⋮</span>
            <span class="chip-dot" style="background: var(--haven-text-muted);"></span>
            {t('缺席', 'A')} <span class="chip-count">4</span>
          </div>
          <div class="chip-draggable chip-draggable-sm chip-active">
            <span class="drag-handle">⋮⋮</span>
            <span class="chip-dot" style="background: var(--haven-info);"></span>
            {t('返回', 'Ret')} <span class="chip-count">2</span>
          </div>
        </div>
      </div>

      <!-- Group 2: Groups -->
      <div class="chip-group">
        <div class="chip-group-header">
          <span class="chip-group-drag">⋮⋮</span>
          <span class="chip-group-title">{t('分组', 'Groups')}</span>
          <span class="chip-group-count">2/3</span>
          <Tooltip content={t('重置排序', 'Reset order')}>
            <button class="chip-group-reset">↺</button>
          </Tooltip>
          <button class="chip-group-toggle chip-group-toggle-on">{t('启用', 'On')}</button>
        </div>
        <div class="chip-group-body">
          <div class="chip-draggable chip-draggable-sm chip-active">
            <span class="drag-handle">⋮⋮</span>
            {t('美国', 'USA')} <span class="chip-count">8</span>
          </div>
          <div class="chip-draggable chip-draggable-sm chip-active">
            <span class="drag-handle">⋮⋮</span>
            {t('中国', 'China')} <span class="chip-count">12</span>
          </div>
          <div class="chip-draggable chip-draggable-sm">
            <span class="drag-handle">⋮⋮</span>
            {t('欧洲', 'Europe')} <span class="chip-count">5</span>
          </div>
        </div>
      </div>

      <!-- Group 3: Expected (bypassed) -->
      <div class="chip-group chip-group-bypassed">
        <div class="chip-group-header">
          <span class="chip-group-drag">⋮⋮</span>
          <span class="chip-group-title">{t('预期', 'Expected')}</span>
          <span class="chip-group-count chip-group-count-warning">0/2</span>
          <Tooltip content={t('重置排序', 'Reset order')}>
            <button class="chip-group-reset">↺</button>
          </Tooltip>
          <button class="chip-group-toggle chip-group-toggle-off">{t('停用', 'Off')}</button>
        </div>
        <div class="chip-group-body">
          <div class="chip-draggable chip-draggable-sm chip-bypassed">
            {t('预期内', 'Expected')} <span class="chip-count">22</span>
          </div>
          <div class="chip-draggable chip-draggable-sm chip-bypassed">
            {t('范围外', 'Out of scope')} <span class="chip-count">3</span>
          </div>
        </div>
      </div>
    </div>

    <h3>{t('紧凑/侧栏宽度', 'Compact / Sidebar Width')}</h3>
    <div class="narrow-frame" style="width: 380px;">
      <div class="narrow-frame-label">380px</div>
      <div class="chip-groups chip-groups-compact">
        <div class="chip-group chip-group-compact">
          <div class="chip-group-header chip-group-header-compact">
            <span class="chip-group-drag">⋮⋮</span>
            <span class="chip-group-title">{t('状态', 'Status')}</span>
            <Tooltip content={t('重置', 'Reset')}>
              <button class="chip-group-reset">↺</button>
            </Tooltip>
            <button class="chip-group-toggle chip-group-toggle-on chip-group-toggle-compact">{t('启用', 'On')}</button>
          </div>
          <div class="chip-group-body chip-group-body-compact">
            <div class="chip-draggable chip-draggable-xs chip-active">
              <span class="drag-handle">⋮⋮</span>
              <span class="chip-dot" style="background: var(--haven-success);"></span>
              {t('在场', 'P')} <span class="chip-count">18</span>
            </div>
            <div class="chip-draggable chip-draggable-xs chip-active">
              <span class="drag-handle">⋮⋮</span>
              <span class="chip-dot" style="background: var(--haven-warning);"></span>
              {t('迟到', 'Late')} <span class="chip-count">3</span>
            </div>
            <div class="chip-draggable chip-draggable-xs">
              <span class="drag-handle">⋮⋮</span>
              <span class="chip-dot" style="background: var(--haven-danger);"></span>
              {t('早退', 'Left Early')} <span class="chip-count">1</span>
            </div>
            <div class="chip-draggable chip-draggable-xs chip-active">
              <span class="drag-handle">⋮⋮</span>
              <span class="chip-dot" style="background: var(--haven-text-muted);"></span>
              {t('缺席', 'A')} <span class="chip-count">4</span>
            </div>
          </div>
        </div>
        <div class="chip-group chip-group-compact">
          <div class="chip-group-header chip-group-header-compact">
            <span class="chip-group-drag">⋮⋮</span>
            <span class="chip-group-title">{t('分组', 'Groups')}</span>
            <Tooltip content={t('重置', 'Reset')}>
              <button class="chip-group-reset">↺</button>
            </Tooltip>
            <button class="chip-group-toggle chip-group-toggle-on chip-group-toggle-compact">{t('启用', 'On')}</button>
          </div>
          <div class="chip-group-body chip-group-body-compact">
            <div class="chip-draggable chip-draggable-xs chip-active">
              <span class="drag-handle">⋮⋮</span>
              {t('美国', 'USA')} <span class="chip-count">8</span>
            </div>
            <div class="chip-draggable chip-draggable-xs chip-active">
              <span class="drag-handle">⋮⋮</span>
              {t('中国', 'CN')} <span class="chip-count">12</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <p class="section-note" style="margin-top: 16px;">{t(
      '设计要点：组标题栏的 ⋮⋮ 手柄用于拖拽整组。"↺" 重置该组内标签到默认排序。"启用/停用" 切换等同于现有的 Active/Bypass。停用时标签变灰、无拖拽手柄。',
      'Design notes: The ⋮⋮ handle on group headers drags the entire group. "↺" resets chips within that group to default order. "On/Off" toggle equals the existing Active/Bypass. When Off, chips are grayed out with no drag handles.'
    )}</p>
  </section>

  <!-- ===== COLUMN RESIZE INDICATOR ===== -->
  <section class="section">
    <h2>{t('列宽调整指示器', 'Column Resize Indicator')}</h2>
    <p class="section-note">{t(
      '列标题右边缘有一条隐形的 4px 拖拽区域。悬停时显示 2px 蓝色竖线，光标变为 col-resize。拖拽时竖线保持可见。',
      'Column header right edge has an invisible 4px drag zone. On hover, a 2px blue line appears with col-resize cursor. Line stays visible while dragging.'
    )}</p>

    <div class="narrow-frame" style="width: 440px;">
      <div class="narrow-frame-label">{t('悬停第二列右边缘', 'Hover on 2nd column edge')}</div>
      <div class="table-wrapper compact-table-wrapper">
        <table class="compact-table">
          <thead>
            <tr>
              <th style="width: 2ch;">#</th>
              <th class="th-resizable">
                {t('姓名', 'Name')}
                <span class="resize-handle resize-handle-hover"></span>
              </th>
              <th class="th-resizable">{t('状态', 'Status')}<span class="resize-handle"></span></th>
              <th>{t('时间', 'Time')}</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>1</td><td class="td-name">张三</td><td><span class="status-chip status-chip-compact"><span class="status-dot" style="background: {compactStatus('present').dotColor};"></span>{compactStatus('present').label}</span></td><td>9:02</td></tr>
            <tr><td>2</td><td class="td-name">李四</td><td><span class="status-chip status-chip-compact"><span class="status-dot" style="background: {compactStatus('late').dotColor};"></span>{compactStatus('late').label}</span></td><td>9:15</td></tr>
          </tbody>
        </table>
      </div>
      <p class="section-note" style="margin-top: 8px; font-size: 13px;">
        {t('⬆ "姓名" 列右边缘的蓝线表示此处可拖拽调整列宽', '⬆ Blue line on "Name" column right edge indicates the resize drag zone')}
      </p>
    </div>
  </section>

  <!-- ===== TOOLTIPS ===== -->
  <section class="section">
    <h2>{t('工具提示（Tooltip）', 'Tooltips')}</h2>

    <h3>{t('常规组件提示', 'Regular Component Tooltips')}</h3>
    <p class="section-note">{t(
      '提示会自动避免遮挡鼠标：靠近右边时翻到左侧，靠近底部时翻到上方。',
      'Tooltips avoid cursor overlap automatically: flip to left near right edge, and flip upward near bottom edge.'
    )}</p>
    <div class="tooltip-demo-row">
      <div class="tooltip-anchor">
        <button class="btn btn-primary btn-sm">{t('同步数据', 'Sync Data')}</button>
        <div class="tooltip-mock tooltip-mock-bottom">{t('将配置推送到会议端', 'Push config to Meeting client')}</div>
      </div>
      <div class="tooltip-anchor">
        <button class="btn btn-icon btn-icon-sm">✕</button>
        <div class="tooltip-mock tooltip-mock-bottom">{t('关闭面板', 'Close panel')}</div>
      </div>
      <div class="tooltip-anchor">
        <span class="badge badge-warning">{t('⚠ 范围外', '⚠ Out of scope')}</span>
        <div class="tooltip-mock tooltip-mock-bottom">{t('此人不在当前配置的分组中', 'Person not in current profile groups')}</div>
      </div>
      <div class="tooltip-anchor tooltip-anchor-edge-right">
        <button class="btn btn-secondary btn-sm">{t('连接状态', 'Connection')}</button>
        <div class="tooltip-mock tooltip-mock-cursor-left tooltip-mock-wrap">
          {t('已连接到会议端。可以同步配置和会议数据。', 'Connected to Meeting panel. Config and session data can sync.')}
        </div>
      </div>
    </div>

    <h3>{t('表格行提示', 'Table Row Tooltips')}</h3>
    <p class="section-note">{t(
      '在考勤表紧凑模式下，截断文字通过 Tooltip 显示完整内容。表格 Tooltip 支持多行换行，延迟 500ms。',
      'In compact attendance mode, truncated text shows full content via tooltip. Table tooltips support multiline wrapping with 500ms delay.'
    )}</p>
    <div class="narrow-frame" style="width: 360px;">
      <div class="narrow-frame-label">{t('截断名称悬停', 'Truncated name hover')}</div>
      <div class="table-wrapper compact-table-wrapper">
        <table class="compact-table">
          <thead>
            <tr>
              <th>#</th>
              <th>{t('姓名', 'Name')}</th>
              <th>{t('状态', 'Status')}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td class="td-name td-truncate" style="max-width: 100px;">
                <span class="truncate-text">张三丰太极拳大师</span>
                <div class="tooltip-mock tooltip-mock-cursor">张三丰太极拳大师</div>
              </td>
              <td><span class="badge badge-success badge-compact">{t('在场','P')}</span></td>
            </tr>
            <tr>
              <td>2</td>
              <td class="td-name td-truncate" style="max-width: 100px;">
                <span class="truncate-text">Bartholomew Johnson III</span>
                <div class="tooltip-mock tooltip-mock-cursor">Bartholomew Johnson III</div>
              </td>
              <td><span class="badge badge-warning badge-compact">{t('迟到','Late')}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <h3>{t('提示样式规格', 'Tooltip Spec')}</h3>
    <div class="tooltip-spec-grid">
      <div class="tooltip-spec-item">
        <div class="tooltip-mock-static">{t('这是一条标准提示', 'This is a standard tooltip')}</div>
        <small>{t('深色背景 #1a1a2e · 白字 · 圆角 6px · shadow-sm · 延迟 500ms · 边缘自动翻转 · 窄屏更小最大宽度', 'Dark bg #1a1a2e · white text · 6px radius · shadow-sm · 500ms delay · edge-aware flipping · tighter max-width on narrow viewports')}</small>
      </div>
    </div>
  </section>

  <!-- ===== SLIDE-OVER ANIMATION NOTE ===== -->
  <section class="section">
    <h2>{t('侧滑面板动画', 'Slide-Over Panel Transition')}</h2>
    <p class="section-note">{t(
      '侧滑面板是本系统中唯一允许装饰性动画的组件。使用 CSS transform 从右侧滑入：',
      'The slide-over panel is the only component where decorative animation is allowed. Uses CSS transform to slide in from right:'
    )}</p>
    <div class="code-block">
      <code>
        transform: translateX(100%) → translateX(0)<br/>
        transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1)<br/>
        backdrop: opacity 0 → 0.5, transition 0.2s ease
      </code>
    </div>
    <p class="section-note">{t(
      '关闭时反向动画。这是一个例外——因为面板出现/消失是空间位移，动画帮助用户理解来源。按钮、标签、对话框等仍然不使用装饰动画。',
      'Reverse on close. This is an exception — panel appear/disappear is spatial movement, animation helps user understand origin. Buttons, badges, dialogs still use no decorative animation.'
    )}</p>
  </section>

  <!-- ===== DARK MODE NOTES ===== -->
  <section class="section">
    <h2>{t('深色模式（未来）', 'Dark Mode (Future)')}</h2>
    <p class="section-note">{t(
      '本设计系统的色彩令牌已为深色模式做好准备。只需替换语义令牌的值：',
      'The token system is dark-mode-ready. Simply swap semantic token values:'
    )}</p>
    <div class="darkmode-preview">
      <div class="darkmode-card">
        <h4>{t('深色模式映射示例', 'Dark Mode Token Mapping')}</h4>
        <div class="darkmode-pairs">
          <div class="dm-pair">
            <span class="dm-light" style="background: #ffffff;"></span>
            <span class="dm-arrow">→</span>
            <span class="dm-dark" style="background: #1a1a2e;"></span>
            <span class="dm-label">--haven-bg</span>
          </div>
          <div class="dm-pair">
            <span class="dm-light" style="background: #f5f5f9;"></span>
            <span class="dm-arrow">→</span>
            <span class="dm-dark" style="background: #252540;"></span>
            <span class="dm-label">--haven-surface</span>
          </div>
          <div class="dm-pair">
            <span class="dm-light" style="background: #1a1a2e;"></span>
            <span class="dm-arrow">→</span>
            <span class="dm-dark" style="background: #e2e4ec;"></span>
            <span class="dm-label">--haven-text</span>
          </div>
          <div class="dm-pair">
            <span class="dm-light" style="background: #e2e4ec;"></span>
            <span class="dm-arrow">→</span>
            <span class="dm-dark" style="background: #3d3d56;"></span>
            <span class="dm-label">--haven-border</span>
          </div>
          <div class="dm-pair">
            <span class="dm-light" style="background: #1e3a5f;"></span>
            <span class="dm-arrow">→</span>
            <span class="dm-dark" style="background: #5b8cc9;"></span>
            <span class="dm-label">--haven-primary</span>
          </div>
        </div>
        <p class="dm-note">{t(
          '实现方式：@media (prefers-color-scheme: dark) 或手动切换 .opus-dark 类。语义色（success/warning/danger）保持不变。',
          'Implementation: @media (prefers-color-scheme: dark) or manual .opus-dark class toggle. Semantic colors (success/warning/danger) stay the same.'
        )}</p>
      </div>
    </div>
  </section>

  <!-- ===== COLLAPSIBLE FILTER GROUPS ===== -->
  <section class="section">
    <h2>{t('可折叠筛选区', 'Collapsible Filter Section')}</h2>
    <p class="section-note">{t(
      '多个筛选组会占用纵向空间。方案：整体折叠按钮 + 组级折叠，互不冲突。整体折叠隐藏所有筛选组；展开后每组可独立折叠/展开。',
      'Multiple filter groups take vertical space. Solution: section-level collapse + per-group collapse, non-conflicting. Section collapse hides all; when open, each group independently folds.'
    )}</p>

    <h3>{t('方案演示：整体 + 分组折叠', 'Demo: Section + Group Collapse')}</h3>

    <!-- Full width demo -->
    <div class="filter-collapse-demo">
      <!-- Section header bar -->
      <div class="filter-section-bar">
        <button
          class="filter-section-toggle"
          onclick={() => filterSectionOpen = !filterSectionOpen}
          aria-expanded={filterSectionOpen}
        >
          <span class="filter-toggle-icon">{filterSectionOpen ? '▼' : '▶'}</span>
          <span>{t('筛选与排序', 'Filters & Sorting')}</span>
          <span class="filter-section-summary">{filterSectionOpen ? '' : t('3 个组 · 2 启用', '3 groups · 2 active')}</span>
        </button>
        <span class="filter-section-actions">
          <button class="btn btn-ghost btn-xs" onclick={() => { filterNameSearch = ''; filterGroupStatus = 'expanded'; filterGroupGroups = 'expanded'; filterGroupExpected = 'expanded'; }}>{t('全部清除', 'Clear all')}</button>
          <button class="btn btn-ghost btn-xs" onclick={() => { filterGroupStatus = 'expanded'; filterGroupGroups = 'expanded'; filterGroupExpected = 'expanded'; }}>{t('全部展开', 'Expand all')}</button>
          <button class="btn btn-ghost btn-xs" onclick={() => { filterGroupStatus = 'collapsed'; filterGroupGroups = 'collapsed'; filterGroupExpected = 'collapsed'; }}>{t('全部折叠', 'Collapse all')}</button>
        </span>
      </div>

      {#if filterSectionOpen}
        <!-- Name/Pinyin search — sits above chip groups, not inside any group -->
        <div class="filter-name-search">
          <label for="opus-filter-name" class="filter-name-label">{t('搜索', 'Search')}</label>
          <div class="filter-name-input-wrap">
            <input
              id="opus-filter-name"
              type="text"
              class="filter-name-input"
              placeholder={t('输入姓名或拼音…', 'Name or pinyin…')}
              bind:value={filterNameSearch}
            />
            {#if filterNameSearch}
              <button class="filter-name-clear" onclick={() => filterNameSearch = ''} aria-label={t('清除', 'Clear')}>✕</button>
            {/if}
          </div>
        </div>

        <div class="filter-groups-container">
          <!-- Group 1: Status (expanded) -->
          <div class="filter-group">
            <button
              class="filter-group-header"
              onclick={() => filterGroupStatus = filterGroupStatus === 'expanded' ? 'collapsed' : 'expanded'}
              aria-expanded={filterGroupStatus === 'expanded'}
            >
              <span class="filter-toggle-icon">{filterGroupStatus === 'expanded' ? '▼' : '▶'}</span>
              <span class="filter-group-name">{t('状态', 'Status')}</span>
              <span class="filter-group-badge">6</span>
              <span class="filter-group-active-dot"></span>
            </button>
            {#if filterGroupStatus === 'expanded'}
              <div class="filter-group-body">
                <div class="chip-draggable chip-draggable-sm chip-active">
                  <span class="drag-handle">⋮⋮</span>
                  <span class="chip-dot" style="background: var(--haven-success);"></span>
                  {t('在场', 'Present')} <span class="chip-count">18</span>
                </div>
                <div class="chip-draggable chip-draggable-sm chip-active">
                  <span class="drag-handle">⋮⋮</span>
                  <span class="chip-dot" style="background: var(--haven-warning);"></span>
                  {t('迟到', 'Late')} <span class="chip-count">3</span>
                </div>
                <div class="chip-draggable chip-draggable-sm">
                  <span class="drag-handle">⋮⋮</span>
                  <span class="chip-dot" style="background: var(--haven-danger);"></span>
                  {t('早退', 'Left Early')} <span class="chip-count">1</span>
                </div>
                <div class="chip-draggable chip-draggable-sm chip-active">
                  <span class="drag-handle">⋮⋮</span>
                  <span class="chip-dot" style="background: var(--haven-text-muted);"></span>
                  {t('缺席', 'Absent')} <span class="chip-count">4</span>
                </div>
                <div class="chip-draggable chip-draggable-sm chip-active">
                  <span class="drag-handle">⋮⋮</span>
                  <span class="chip-dot" style="background: var(--haven-info);"></span>
                  {t('返回', 'Returned')} <span class="chip-count">2</span>
                </div>
                <div class="chip-draggable chip-draggable-sm">
                  <span class="drag-handle">⋮⋮</span>
                  <span class="chip-dot" style="background: #9333ea;"></span>
                  {t('访客', 'Guest')} <span class="chip-count">1</span>
                </div>
              </div>
            {/if}
          </div>

          <!-- Group 2: Groups (collapsed) -->
          <div class="filter-group">
            <button
              class="filter-group-header"
              onclick={() => filterGroupGroups = filterGroupGroups === 'expanded' ? 'collapsed' : 'expanded'}
              aria-expanded={filterGroupGroups === 'expanded'}
            >
              <span class="filter-toggle-icon">{filterGroupGroups === 'expanded' ? '▼' : '▶'}</span>
              <span class="filter-group-name">{t('分组', 'Groups')}</span>
              <span class="filter-group-badge">3</span>
              <span class="filter-group-active-dot"></span>
            </button>
            {#if filterGroupGroups === 'expanded'}
              <div class="filter-group-body">
                <div class="chip-draggable chip-draggable-sm chip-active">
                  <span class="drag-handle">⋮⋮</span>
                  {t('美国', 'USA')} <span class="chip-count">8</span>
                </div>
                <div class="chip-draggable chip-draggable-sm chip-active">
                  <span class="drag-handle">⋮⋮</span>
                  {t('中国', 'China')} <span class="chip-count">12</span>
                </div>
                <div class="chip-draggable chip-draggable-sm">
                  <span class="drag-handle">⋮⋮</span>
                  {t('欧洲', 'Europe')} <span class="chip-count">5</span>
                </div>
              </div>
            {/if}
          </div>

          <!-- Group 3: Expected (bypassed) -->
          <div class="filter-group filter-group-bypassed">
            <button
              class="filter-group-header"
              onclick={() => filterGroupExpected = filterGroupExpected === 'expanded' ? 'collapsed' : 'expanded'}
              aria-expanded={filterGroupExpected === 'expanded'}
            >
              <span class="filter-toggle-icon">{filterGroupExpected === 'expanded' ? '▼' : '▶'}</span>
              <span class="filter-group-name">{t('预期', 'Expected')}</span>
              <span class="filter-group-badge">2</span>
              <span class="filter-group-bypassed-label">{t('已停用', 'Bypassed')}</span>
            </button>
            {#if filterGroupExpected === 'expanded'}
              <div class="filter-group-body">
                <div class="chip-draggable chip-draggable-sm chip-bypassed">
                  {t('预期内', 'Expected')} <span class="chip-count">22</span>
                </div>
                <div class="chip-draggable chip-draggable-sm chip-bypassed">
                  {t('范围外', 'Out of scope')} <span class="chip-count">3</span>
                </div>
              </div>
            {/if}
          </div>
        </div>
      {/if}
    </div>

    <h3 style="margin-top: 20px;">{t('紧凑模式（侧栏）', 'Compact Mode (Sidebar)')}</h3>
    <div class="narrow-frame" style="width: 380px;">
      <div class="narrow-frame-label">380px</div>
      <div class="filter-collapse-demo filter-collapse-compact">
        <div class="filter-section-bar filter-section-bar-compact">
          <button class="filter-section-toggle filter-section-toggle-compact" aria-expanded="true">
            <span class="filter-toggle-icon">▼</span>
            <span>{t('筛选', 'Filters')}</span>
          </button>
          <span class="filter-section-actions">
            <button class="btn btn-ghost btn-xs">{t('清除', 'Clear')}</button>
            <button class="btn btn-ghost btn-xs">{t('展开', 'All')}</button>
            <button class="btn btn-ghost btn-xs">{t('折叠', 'None')}</button>
          </span>
        </div>
        <!-- Compact name search -->
        <div class="filter-name-search filter-name-search-compact">
          <div class="filter-name-input-wrap">
            <input
              type="text"
              class="filter-name-input filter-name-input-compact"
              placeholder={t('姓名/拼音…', 'Name/pinyin…')}
            />
          </div>
        </div>
        <div class="filter-groups-container filter-groups-compact">
          <div class="filter-group filter-group-inline">
            <button class="filter-group-header filter-group-header-compact" aria-expanded="true">
              <span class="filter-toggle-icon">▼</span>
              <span class="filter-group-name">{t('状态', 'Status')}</span>
              <span class="filter-group-badge">6</span>
            </button>
            <div class="filter-group-body filter-group-body-compact">
              <div class="chip-draggable chip-draggable-xs chip-active">
                <span class="drag-handle">⋮⋮</span>
                <span class="chip-dot" style="background: var(--haven-success);"></span>
                {t('在场', 'P')} <span class="chip-count">18</span>
              </div>
              <div class="chip-draggable chip-draggable-xs chip-active">
                <span class="drag-handle">⋮⋮</span>
                <span class="chip-dot" style="background: var(--haven-warning);"></span>
                {t('迟到', 'Late')} <span class="chip-count">3</span>
              </div>
              <div class="chip-draggable chip-draggable-xs">
                <span class="drag-handle">⋮⋮</span>
                <span class="chip-dot" style="background: var(--haven-danger);"></span>
                {t('早退', 'Left Early')} <span class="chip-count">1</span>
              </div>
            </div>
          </div>
          <div class="filter-group filter-group-inline">
            <button class="filter-group-header filter-group-header-compact" aria-expanded="false">
              <span class="filter-toggle-icon">▶</span>
              <span class="filter-group-name">{t('分组', 'Groups')}</span>
              <span class="filter-group-badge">3</span>
            </button>
            <!-- collapsed — body hidden -->
          </div>
        </div>
      </div>
    </div>

    <p class="section-note" style="margin-top: 14px;">{t(
      '设计要点：(1) 整体折叠按钮在最上面，折叠后显示简要摘要（"3 个组 · 2 启用"）。(2) 每组独立点击标题折叠/展开，折叠后仅占一行。(3) 停用的组保持折叠状态也仅占一行、灰色文字。(4) 侧栏模式下更紧凑，间距和字号都缩小。',
      'Design notes: (1) Section collapse at top — shows summary when collapsed. (2) Each group independently folds, one line when collapsed. (3) Bypassed groups stay dim, single line. (4) Sidebar mode is tighter with smaller gaps and fonts.'
    )}</p>
  </section>

  <!-- ===== LAYOUT & UX: MEETING CLIENT ===== -->
  <section class="section">
    <h2>{t('布局方案：会议客户端', 'Layout: Meeting Client')}</h2>
    <p class="section-note">{t(
      '核心问题：当前 Meeting 页面打开后，标题（2.5em）、导航、摘要卡片、筛选区全部堆叠，实际考勤表完全看不到，需滚动一整页。解决方案：压缩固定区域到 ≤120px，让表格立刻可见。',
      'Core problem: Meeting page loads with title (2.5em), nav tabs, summary cards, filters all stacked — the actual attendance table is below the fold. Solution: compress fixed chrome to ≤120px so the table is immediately visible.'
    )}</p>

    <h3>{t('方案：超紧凑标题栏', 'Proposal: Ultra-Compact Header Bar')}</h3>

    <!-- Meeting header mockup: 347px width -->
    <div class="narrow-frame" style="width: 380px;">
      <div class="narrow-frame-label">380px — {t('会议端 WebView', 'Meeting WebView')}</div>

      <!-- NEW: Compact meeting header -->
      <div class="meeting-header-demo">
        <div class="mh-bar">
          <span class="mh-app-name">{t('考勤', 'Attend')}</span>
          <div class="mh-bar-center">
            <span class="mh-connection-dot mh-connected"></span>
            <span class="mh-connection-text">{t('已连接', 'Connected')}</span>
          </div>
          <div class="mh-bar-right">
            <Tooltip content={t('同步数据', 'Sync Data')}>
              <button class="mh-icon-btn">⇅</button>
            </Tooltip>
            <Tooltip content={t('展开/折叠', 'Expand')}>
              <button class="mh-icon-btn">⤢</button>
            </Tooltip>
            <Tooltip content={t('切换语言', 'Language')}>
              <button class="mh-icon-btn mh-lang-btn">中/En</button>
            </Tooltip>
          </div>
        </div>

        <!-- Scrollable tab nav -->
        <div class="mh-tabs">
          <button class="mh-tab mh-tab-active">{t('状态', 'Status')}</button>
          <button class="mh-tab">{t('手动考勤', 'Manual')}</button>
          <button class="mh-tab">{t('进出记录', 'Log')}</button>
          <button class="mh-tab">{t('举手', 'Hands')}</button>
        </div>

        <!-- Inline summary strip (replaces summary cards) -->
        <div class="mh-summary-strip">
          <span class="mh-stat"><span class="mh-stat-num mh-stat-present">24</span><span class="mh-stat-label">{t('在场', 'Here')}</span></span>
          <span class="mh-stat-divider">·</span>
          <span class="mh-stat"><span class="mh-stat-num mh-stat-missing">3</span><span class="mh-stat-label">{t('缺席', 'A')}</span></span>
          <span class="mh-stat-divider">·</span>
          <span class="mh-stat"><span class="mh-stat-num mh-stat-late">2</span><span class="mh-stat-label">{t('迟到', 'Late')}</span></span>
          <span class="mh-stat-divider">·</span>
          <span class="mh-stat"><span class="mh-stat-num">1</span><span class="mh-stat-label">{t('早退', 'Left Early')}</span></span>
          <span class="mh-stat-divider">·</span>
          <span class="mh-stat"><span class="mh-stat-num mh-stat-total">30</span><span class="mh-stat-label">{t('总计', 'Total')}</span></span>
        </div>

        <!-- Placeholder for table: shows it starts immediately -->
        <div class="mh-table-placeholder">
          <div class="mh-table-label">↑ {t('以上共 ~100px — 表格从这里开始', 'Above is ~100px — table starts here')} ↓</div>
          <div class="mh-table-mock">
            <div class="mh-table-row mh-table-header-row">
              <span>#</span><span>{t('姓名', 'Name')}</span><span>{t('状态', 'St')}</span><span>{t('时间', 'Time')}</span>
            </div>
            <div class="mh-table-row"><span>1</span><span>张三</span><span class="badge badge-success badge-compact">{t('在','P')}</span><span>9:02</span></div>
            <div class="mh-table-row"><span>2</span><span>李四</span><span class="badge badge-warning badge-compact">{t('迟','L')}</span><span>9:15</span></div>
            <div class="mh-table-row"><span>3</span><span>王五</span><span class="badge badge-success badge-compact">{t('在','P')}</span><span>9:00</span></div>
          </div>
        </div>
      </div>
    </div>

    <h3 style="margin-top: 20px;">{t('对比：当前 vs 新方案', 'Comparison: Current vs. New')}</h3>
    <div class="download-changes-table">
      <table class="compact-table" style="font-size: 15px;">
        <thead>
          <tr>
            <th>{t('元素', 'Element')}</th>
            <th>{t('当前高度', 'Current Height')}</th>
            <th>{t('新方案高度', 'New Height')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t('标题 h1', 'Title h1')}</td>
            <td>~50px (2.5em)</td>
            <td style="color: var(--haven-success);">~24px ({t('缩为工具栏一部分', 'Inline in toolbar')})</td>
          </tr>
          <tr>
            <td>{t('同步 + 窗口控制', 'Sync + window controls')}</td>
            <td>~36px ({t('独立按钮行', 'Separate button row')})</td>
            <td style="color: var(--haven-success);">0px ({t('合并到标题栏', 'Merged into header bar')})</td>
          </tr>
          <tr>
            <td>{t('标签导航', 'Tab nav')}</td>
            <td>~48px</td>
            <td>~32px ({t('更紧凑', 'Tighter')})</td>
          </tr>
          <tr>
            <td>{t('摘要卡片', 'Summary cards')}</td>
            <td>~80px ({t('网格卡片', 'Grid cards')})</td>
            <td style="color: var(--haven-success);">~22px ({t('单行数字条', 'Single-line strip')})</td>
          </tr>
          <tr>
            <td>{t('筛选区', 'Filters')}</td>
            <td>~120px+</td>
            <td>{t('可折叠', 'Collapsible')}</td>
          </tr>
          <tr style="font-weight: 600;">
            <td>{t('表格开始位置', 'Table starts at')}</td>
            <td style="color: var(--haven-danger);">~350px ✗</td>
            <td style="color: var(--haven-success);">~100px ✓</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="section-note" style="margin-top: 14px;">{t(
      '关键改动：(1) 标题缩为 2 个字 + 工具栏图标，一行 24px 搞定。(2) 同步/窗口控制/语言切换合并为标题栏右侧图标按钮（不再是独立按钮）。(3) 摘要卡片变成单行数字条（24·3·2·1·30 格式），永远可见不占空间。(4) 筛选区默认折叠，展开时不推表格太远。',
      'Key changes: (1) Title shrinks to 2-char abbrev + toolbar icons, single 24px line. (2) Sync/window/language merged as icon buttons in header bar. (3) Summary cards become single-line stat strip (24·3·2·1·30 format), always visible. (4) Filters collapsed by default.'
    )}</p>
  </section>

  <!-- ===== LAYOUT & UX: MAIN CLIENT ===== -->
  <section class="section">
    <h2>{t('布局方案：主客户端', 'Layout: Main Client')}</h2>

    <h3>1. {t('语言切换', 'Language Switch')}</h3>
    <p class="section-note">{t(
      '保留手动切换按钮，但改为更低调的形式。原因：(a) 系统语言检测无法涵盖所有场景（海外中文用户系统可能是英文）。(b) 让用户立刻知道 app 双语。(c) 不占空间。',
      'Keep manual toggle but make it subtler. Reasons: (a) System language detection misses overseas Chinese users with English OS. (b) Users immediately see bilingual support. (c) Minimal space.'
    )}</p>
    <div class="lang-toggle-demo">
      <span class="lang-toggle-label">{t('当前', 'Current')}:</span>
      <button class="lang-toggle-current">中文 / English → {t('切换整个 app 语言', 'Switches app language')}</button>
      <span class="lang-toggle-arrow">→</span>
      <span class="lang-toggle-label">{t('建议', 'Proposed')}:</span>
      <button class="mh-icon-btn mh-lang-btn">中/En</button>
      <span class="lang-toggle-note">{t('紧凑图标按钮', 'Compact icon button')}</span>
    </div>

    <h3>2. {t('页面宽度限制', 'Page Width Limits')}</h3>
    <div class="width-rules-table">
      <table class="compact-table" style="font-size: 15px;">
        <thead>
          <tr>
            <th>{t('客户端', 'Client')}</th>
            <th>min-width</th>
            <th>max-width</th>
            <th>{t('边距', 'Margin')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t('会议', 'Meeting')}</td>
            <td>320px</td>
            <td>{t('无限制（撑满）', 'None (fill)')}</td>
            <td>8px {t('两侧', 'sides')}</td>
          </tr>
          <tr>
            <td>{t('主客户端', 'Main Client')}</td>
            <td>600px</td>
            <td>1080px</td>
            <td>auto ({t('居中', 'centered')})</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="section-note">{t(
      '会议端：Zoom AppBar 整体 347-787px（即整个页面），弹出后 320-1914px。8px 边距后内容区 331-771px。不设 max-width，让表格用尽所有空间。主客户端：当作网页处理，1080px 上限保持可读性。',
      'Meeting: Zoom AppBar is 347-787px (the entire page, not a sidebar). Popped out: 320-1914px. With 8px margin, content is 331-771px. No max-width, let tables use all space. Main client: treat as webpage, 1080px cap for readability.'
    )}</p>

    <h3>3. {t('主客户端导航改进', 'MainClient Navigation Improvement')}</h3>
    <p class="section-note">{t(
      '当前问题：主页 header 始终显示在子页面上方 + 子页面有额外的返回按钮 → 浪费空间、视觉混乱。方案：子页面独立渲染，主页 header 不跟随。用面包屑导航代替返回按钮。',
      'Current issue: home header persists above sub-pages + sub-pages have extra back button → wasted space, visual clutter. Solution: sub-pages render independently, home header does not follow. Use breadcrumb nav instead of back button.'
    )}</p>
    <div class="breadcrumb-demo">
      <div class="breadcrumb-bar">
        <a href="#/client" class="breadcrumb-link">{t('主页', 'Home')}</a>
        <span class="breadcrumb-sep">›</span>
        <span class="breadcrumb-current">{t('花名册管理', 'Roster Management')}</span>
      </div>
      <p class="section-note" style="margin-top: 8px; font-size: 13px;">{t(
        '⬆ 面包屑取代持久 header + 返回按钮。一行 ~28px，不会吃掉页面空间。',
        '⬆ Breadcrumb replaces persistent header + back button. Single line ~28px, doesn\'t eat page space.'
      )}</p>
    </div>

    <h3>4–5. {t('同步按钮 & 窗口控制', 'Sync Button & Window Controls')}</h3>
    <p class="section-note">{t(
      '同步按钮保留，但统一到标题栏/工具栏。窗口控制（展开/折叠/弹出）同样合并为标题栏图标，不单独成行。在会议客户端标题栏中已演示（上方 380px 示例）。主客户端不需要窗口控制。',
      'Sync button stays but unified into header/toolbar. Window controls (expand/collapse/popout) merge as header bar icons rather than separate row. Already shown in Meeting header demo above. Main client doesn\'t need window controls.'
    )}</p>

    <h3>6. {t('App 标题处理', 'App Title Treatment')}</h3>
    <div class="title-comparison-demo">
      <div class="title-compare-row">
        <div class="title-compare-item">
          <span class="title-compare-label">{t('当前（会议）', 'Current (Meeting)')}</span>
          <div class="title-compare-mock title-compare-old">
            <h1 style="font-size: 2.2em; margin: 0;">Zoom 考勤</h1>
          </div>
          <span class="title-compare-size">~50px, {t('很大', 'very large')}</span>
        </div>
        <span class="title-compare-arrow">→</span>
        <div class="title-compare-item">
          <span class="title-compare-label">{t('建议（会议）', 'Proposed (Meeting)')}</span>
          <div class="title-compare-mock title-compare-new">
            <div class="mh-bar" style="border: none; background: transparent;">
              <span class="mh-app-name">{t('考勤', 'Attend')}</span>
              <div class="mh-bar-right">
                <button class="mh-icon-btn">⇅</button>
                <button class="mh-icon-btn">⤢</button>
                <button class="mh-icon-btn mh-lang-btn">中/En</button>
              </div>
            </div>
          </div>
          <span class="title-compare-size">~28px, {t('紧凑', 'compact')}</span>
        </div>
      </div>
      <p class="section-note" style="margin-top: 8px;">{t(
        '会议端：标题缩短为 "考勤"（2 字），嵌入工具栏左侧，15px 半粗体。节省 ~25px 垂直空间。主客户端：标题可保留全名 "Zoom 考勤追踪"，但缩到 24px 嵌入导航栏，不再独占一行。',
        'Meeting: Title shortened to "考勤" (2 chars), embedded in toolbar left, 15px semi-bold. Saves ~25px vertical space. Main client: title can keep full name but shrink to 24px in navbar, no dedicated line.'
      )}</p>
    </div>
  </section>

  <!-- ===== DOWNLOAD TRAY / EXPORT CENTER ===== -->
  <section class="section">
    <h2>{t('下载中心（重设计）', 'Download Center (Redesign)')}</h2>
    <p class="section-note">{t(
      '当前实现的问题：(1) 浮动按钮遮挡 SlideOverPanel 的提交按钮。(2) 样式不够精致。(3) 没有"正在发生"的进度感。方案：用底部通知栏代替浮动按钮，类似 Chrome 下载条。',
      'Current issues: (1) Floating button blocks SlideOverPanel submit buttons. (2) Styles are underwhelming. (3) No sense of progress. Solution: bottom notification bar instead of floating button, similar to Chrome\'s download bar.'
    )}</p>

    <h3>{t('方案 A：底部通知条（推荐）', 'Option A: Bottom Notification Bar (Recommended)')}</h3>
    <p class="section-note">{t(
      '固定在视口底部的细条，不遮挡页面内容。有活动下载时自动出现，全部完成后可手动关闭。点击展开看详情。',
      'Thin bar fixed to viewport bottom, does not block page content. Auto-appears when downloads are active, can be manually dismissed. Click to expand details.'
    )}</p>

    <!-- Demo: Collapsed bar -->
    <div class="download-bar-demo-container">
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="download-bar" role="button" tabindex="0" onclick={() => downloadBarExpanded = !downloadBarExpanded}>
        <div class="download-bar-left">
          <span class="download-bar-icon">↓</span>
          <span class="download-bar-text">
            {t('2 个文件准备中 · 1 个已完成', '2 files preparing · 1 completed')}
          </span>
          <span class="download-bar-spinner"></span>
        </div>
        <div class="download-bar-right">
          <button class="download-bar-expand" aria-label={t('展开', 'Expand')}>
            {downloadBarExpanded ? '▼' : '▲'}
          </button>
          <button class="download-bar-close" onclick={(e) => { e.stopPropagation(); downloadBarExpanded = false; }} aria-label={t('关闭', 'Close')}>✕</button>
        </div>
      </div>

      <!-- Expanded tray -->
      {#if downloadBarExpanded}
        <div class="download-tray-expanded">
          <!-- Uploading item -->
          <div class="download-item">
            <div class="download-item-icon download-item-uploading">
              <span class="download-spinner-ring"></span>
            </div>
            <div class="download-item-info">
              <span class="download-item-name">session-2026-03-28-abc123.json</span>
              <span class="download-item-status">{t('准备下载中…', 'Preparing download…')}</span>
            </div>
            <div class="download-item-actions">
              <button class="btn btn-ghost btn-xs">{t('复制内容', 'Copy')}</button>
              <button class="btn btn-ghost btn-xs download-item-remove">✕</button>
            </div>
          </div>

          <!-- Ready item -->
          <div class="download-item">
            <div class="download-item-icon download-item-ready">↓</div>
            <div class="download-item-info">
              <span class="download-item-name">roster-export.csv</span>
              <span class="download-item-status download-item-status-ready">{t('可下载 — 点击开始', 'Ready — click to download')}</span>
            </div>
            <div class="download-item-actions">
              <button class="btn btn-primary btn-xs">{t('下载', 'Download')}</button>
              <button class="btn btn-ghost btn-xs">{t('复制', 'Copy')}</button>
              <button class="btn btn-ghost btn-xs download-item-remove">✕</button>
            </div>
          </div>

          <!-- Completed item -->
          <div class="download-item download-item-done">
            <div class="download-item-icon download-item-completed">✓</div>
            <div class="download-item-info">
              <span class="download-item-name">zoom-name-matching.csv</span>
              <span class="download-item-status download-item-status-done">{t('已下载 · 请到浏览器查看', 'Downloaded · check your browser')}</span>
            </div>
            <div class="download-item-actions">
              <button class="btn btn-ghost btn-xs">{t('再次下载', 'Again')}</button>
              <button class="btn btn-ghost btn-xs download-item-remove">✕</button>
            </div>
          </div>

          <!-- Failed item -->
          <div class="download-item download-item-failed">
            <div class="download-item-icon download-item-error">!</div>
            <div class="download-item-info">
              <span class="download-item-name">session-summary.csv</span>
              <span class="download-item-status download-item-status-error">{t('下载失败：网络超时', 'Failed: Network timeout')}</span>
            </div>
            <div class="download-item-actions">
              <button class="btn btn-ghost btn-xs">{t('重试', 'Retry')}</button>
              <button class="btn btn-ghost btn-xs">{t('复制', 'Copy')}</button>
              <button class="btn btn-ghost btn-xs download-item-remove">✕</button>
            </div>
          </div>

          <!-- Tray footer -->
          <div class="download-tray-footer">
            <span class="download-tray-count">4 {t('项', 'items')}</span>
            <div class="download-tray-footer-actions">
              <button class="btn btn-ghost btn-xs">{t('清空已完成', 'Clear completed')}</button>
              <button class="btn btn-ghost btn-xs">{t('全部清空', 'Clear all')}</button>
            </div>
          </div>
        </div>
      {/if}
    </div>

    <h3 style="margin-top: 24px;">{t('空状态 + 小按钮入口', 'Empty State + Small Entry Button')}</h3>
    <p class="section-note">{t(
      '没有下载任务时底部条消失。入口改为页头工具栏的小图标按钮（不浮动、不遮挡）。有活动任务时图标显示数字角标。',
      'When no downloads, the bar disappears. Entry becomes a small icon button in the header toolbar (not floating, no blocking). Shows badge count when active.'
    )}</p>
    <div class="download-entry-demo">
      <div class="download-entry-toolbar">
        <span class="download-entry-label">{t('页头工具栏 →', 'Header toolbar →')}</span>
        <Tooltip content={t('下载中心', 'Download Center')}>
          <button class="download-entry-btn">
            <span class="download-entry-icon">↓</span>
            <span class="download-entry-badge">3</span>
          </button>
        </Tooltip>
        <Tooltip content={t('下载中心', 'Download Center')}>
          <button class="download-entry-btn download-entry-btn-idle">
            <span class="download-entry-icon">↓</span>
          </button>
        </Tooltip>
        <span class="download-entry-note">{t('← 有任务时 / 无任务时 →', '← Active / Idle →')}</span>
      </div>
    </div>

    <h3 style="margin-top: 20px;">{t('关键变化总结', 'Key Changes Summary')}</h3>
    <div class="download-changes-table">
      <table class="compact-table" style="font-size: 15px;">
        <thead>
          <tr>
            <th>{t('方面', 'Aspect')}</th>
            <th>{t('当前', 'Current')}</th>
            <th>{t('新方案', 'New Design')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t('入口', 'Entry')}</td>
            <td>{t('浮动按钮 (fixed)', 'Floating button (fixed)')}</td>
            <td>{t('页头图标 + 底部条', 'Header icon + bottom bar')}</td>
          </tr>
          <tr>
            <td>{t('遮挡问题', 'Blocking')}</td>
            <td style="color: var(--haven-danger);">{t('遮挡提交按钮 ✗', 'Blocks submit buttons ✗')}</td>
            <td style="color: var(--haven-success);">{t('不遮挡任何按钮 ✓', 'Blocks nothing ✓')}</td>
          </tr>
          <tr>
            <td>{t('进度感', 'Progress')}</td>
            <td>{t('仅文字状态', 'Text status only')}</td>
            <td>{t('旋转动画 + 状态图标', 'Spinner + status icons')}</td>
          </tr>
          <tr>
            <td>{t('空间占用', 'Space')}</td>
            <td>{t('始终占位', 'Always present')}</td>
            <td>{t('无任务时消失', 'Disappears when empty')}</td>
          </tr>
          <tr>
            <td>{t('详情', 'Details')}</td>
            <td>{t('SlideOverPanel', 'SlideOverPanel')}</td>
            <td>{t('底部展开托盘', 'Bottom expand tray')}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="section-note" style="margin-top: 14px;">{t(
      '核心解决的问题：(1) 浮动按钮不再存在 → 不遮挡 SlideOverPanel 底部按钮。(2) 底部条仅 40px 高，展开后也不覆盖主内容（向上推开）。(3) "请到浏览器查看" 提示直接写在每个文件项的状态行。(4) 入口是页头工具栏图标，有角标显示活动数。',
      'Key problems solved: (1) No more floating button → no SlideOverPanel blocking. (2) Bottom bar is only 40px tall, expands upward without covering main content. (3) "Check your browser" hint is inline on each file item. (4) Entry is a header toolbar icon with activity badge.'
    )}</p>
  </section>

  <!-- ===== DESIGN TOKEN TABLE ===== -->
  <section class="section">
    <h2>{t('设计令牌速查', 'Design Token Quick Reference')}</h2>
    <div class="table-wrapper">
      <table class="token-table">
        <thead>
          <tr>
            <th>{t('令牌', 'Token')}</th>
            <th>{t('值', 'Value')}</th>
            <th>{t('用途', 'Usage')}</th>
          </tr>
        </thead>
        <tbody>
          <tr><td><code>--haven-primary</code></td><td>#1e3a5f</td><td>{t('主按钮、链接、焦点环', 'Primary buttons, links, focus rings')}</td></tr>
          <tr><td><code>--haven-primary-hover</code></td><td>#274b78</td><td>{t('主色悬停', 'Primary hover')}</td></tr>
          <tr><td><code>--haven-primary-tint</code></td><td>#e8eef6</td><td>{t('选中行、激活标签背景', 'Selected rows, active tab bg')}</td></tr>
          <tr><td><code>--haven-success</code></td><td>#15803d</td><td>{t('在场、新增、成功', 'Present, add, success')}</td></tr>
          <tr><td><code>--haven-warning</code></td><td>#b45309</td><td>{t('迟到、注意', 'Late, warning')}</td></tr>
          <tr><td><code>--haven-danger</code></td><td>#b91c1c</td><td>{t('删除、错误、早退', 'Delete, error, left early')}</td></tr>
          <tr><td><code>--haven-info</code></td><td>#0369a1</td><td>{t('信息、返回', 'Info, returned')}</td></tr>
          <tr><td><code>--haven-text</code></td><td>#1a1a2e</td><td>{t('正文文字', 'Body text')}</td></tr>
          <tr><td><code>--haven-text-secondary</code></td><td>#3d3d56</td><td>{t('辅助文字', 'Secondary text')}</td></tr>
          <tr><td><code>--haven-text-muted</code></td><td>#6b7194</td><td>{t('占位符、标签', 'Placeholders, labels')}</td></tr>
          <tr><td><code>--haven-border</code></td><td>#e2e4ec</td><td>{t('边框、分割线', 'Borders, dividers')}</td></tr>
          <tr><td><code>--haven-surface</code></td><td>#f5f5f9</td><td>{t('表头、侧栏背景', 'Table header, sidebar bg')}</td></tr>
          <tr><td><code>--haven-radius-sm</code></td><td>6px</td><td>{t('小元素', 'Small elements')}</td></tr>
          <tr><td><code>--haven-radius</code></td><td>10px</td><td>{t('按钮、输入框、卡片', 'Buttons, inputs, cards')}</td></tr>
          <tr><td><code>--haven-radius-lg</code></td><td>14px</td><td>{t('面板、对话框、表格容器', 'Panels, dialogs, table wrappers')}</td></tr>
          <tr><td><code>--haven-radius-pill</code></td><td>9999px</td><td>{t('状态标签、药丸按钮', 'Status badges, pill buttons')}</td></tr>
          <tr><td><code>--haven-font-body</code></td><td>18px</td><td>{t('正文', 'Body text')}</td></tr>
          <tr><td><code>--haven-font-body-sm</code></td><td>16px</td><td>{t('表格、辅助', 'Tables, secondary')}</td></tr>
          <tr><td><code>--haven-font-caption</code></td><td>13px</td><td>{t('元信息', 'Metadata')}</td></tr>
        </tbody>
      </table>
    </div>
  </section>
</div>

<style>
  /* ============================================================
     OPUS DESIGN SYSTEM — "Calm Authority"
     All styles scoped to .opus-demo
     ============================================================ */

  .opus-demo {
    /* === DESIGN TOKENS === */
    --haven-primary: #1e3a5f;
    --haven-primary-hover: #274b78;
    --haven-primary-tint: #e8eef6;
    --haven-primary-wash: #f4f7fb;

    --haven-success: #15803d;
    --haven-success-bg: #ecfdf5;
    --haven-success-border: #86efac;
    --haven-warning: #b45309;
    --haven-warning-bg: #fffbeb;
    --haven-warning-border: #fcd34d;
    --haven-danger: #b91c1c;
    --haven-danger-bg: #fef2f2;
    --haven-danger-border: #fca5a5;
    --haven-info: #0369a1;
    --haven-info-bg: #ecfeff;
    --haven-info-border: #67e8f9;

    --haven-text: #1a1a2e;
    --haven-text-secondary: #3d3d56;
    --haven-text-muted: #6b7194;
    --haven-border: #e2e4ec;
    --haven-surface: #f5f5f9;
    --haven-bg: #ffffff;

    --haven-radius-sm: 6px;
    --haven-radius: 10px;
    --haven-radius-lg: 14px;
    --haven-radius-pill: 9999px;

    --haven-shadow-sm: 0 1px 3px rgba(26, 26, 46, 0.06);
    --haven-shadow-md: 0 4px 12px rgba(26, 26, 46, 0.08);
    --haven-shadow-lg: 0 12px 32px rgba(26, 26, 46, 0.12);

    --haven-font-body: 18px;
    --haven-font-body-sm: 16px;
    --haven-font-caption: 13px;

    --haven-transition: 0.15s ease;

    /* === BASE === */
    font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    font-size: var(--haven-font-body);
    line-height: 1.7;
    color: var(--haven-text);
    background: var(--haven-bg);
    max-width: 960px;
    margin: 0 auto;
    padding: 0 24px 64px;
  }

  .opus-demo *, .opus-demo *::before, .opus-demo *::after {
    box-sizing: border-box;
  }

  /* === HERO === */
  .hero {
    background: linear-gradient(135deg, var(--haven-primary) 0%, #2a5080 100%);
    color: #ffffff;
    margin: 0 -24px;
    padding: 48px 32px;
    margin-bottom: 40px;
  }

  .hero-inner {
    max-width: 960px;
    margin: 0 auto;
  }

  .hero h1 {
    font-size: 40px;
    font-weight: 700;
    margin: 0 0 12px;
    letter-spacing: -0.5px;
    line-height: 1.2;
  }

  .hero-sub {
    font-size: 20px;
    opacity: 0.85;
    margin: 0 0 20px;
    line-height: 1.6;
  }

  .hero-badge {
    display: inline-block;
    background: rgba(255, 255, 255, 0.15);
    border: 1px solid rgba(255, 255, 255, 0.3);
    padding: 6px 16px;
    border-radius: var(--haven-radius-pill);
    font-size: var(--haven-font-caption);
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }

  /* === SECTIONS === */
  .section {
    margin-bottom: 48px;
  }

  .section h2 {
    font-size: 26px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0 0 24px;
    padding-bottom: 12px;
    border-bottom: 2px solid var(--haven-border);
  }

  .section h3 {
    font-size: 20px;
    font-weight: 600;
    color: var(--haven-text-secondary);
    margin: 28px 0 16px;
  }

  .section h3:first-of-type {
    margin-top: 0;
  }

  /* === PRINCIPLES === */
  .principles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 20px;
  }

  .principle-card {
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    padding: 24px;
  }

  .principle-num {
    display: inline-block;
    font-size: 13px;
    font-weight: 700;
    color: var(--haven-primary);
    background: var(--haven-primary-tint);
    width: 32px;
    height: 32px;
    line-height: 32px;
    text-align: center;
    border-radius: 50%;
    margin-bottom: 12px;
  }

  .principle-card h3 {
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0 0 8px;
  }

  .principle-card p {
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-secondary);
    margin: 0;
    line-height: 1.6;
  }

  /* === COLOR SWATCHES === */
  .color-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 24px;
  }

  .color-swatch {
    width: 140px;
    height: 90px;
    border-radius: var(--haven-radius);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    color: #ffffff;
    font-size: 13px;
    box-shadow: var(--haven-shadow-sm);
  }

  .swatch-label {
    font-weight: 600;
    font-family: 'SF Mono', 'Fira Code', monospace;
  }

  .swatch-name {
    font-size: 11px;
    opacity: 0.8;
    margin-top: 4px;
  }

  /* === TYPOGRAPHY SPECIMENS === */
  .type-specimens {
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    padding: 24px;
  }

  .type-row {
    display: flex;
    align-items: baseline;
    gap: 24px;
    padding: 14px 0;
    border-bottom: 1px solid var(--haven-border);
  }

  .type-row:last-child {
    border-bottom: none;
  }

  .type-meta {
    flex-shrink: 0;
    width: 160px;
    font-size: var(--haven-font-caption);
    color: var(--haven-text-muted);
    font-family: 'SF Mono', 'Fira Code', monospace;
  }

  .type-h1 { font-size: 36px; font-weight: 700; line-height: 1.2; }
  .type-h2 { font-size: 26px; font-weight: 600; line-height: 1.3; }
  .type-h3 { font-size: 20px; font-weight: 600; line-height: 1.4; }
  .type-body { font-size: 18px; font-weight: 400; line-height: 1.7; }
  .type-body-sm { font-size: 16px; font-weight: 400; line-height: 1.6; }
  .type-caption { font-size: 13px; font-weight: 500; color: var(--haven-text-muted); }

  /* === BUTTONS === */
  .button-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    margin-bottom: 16px;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-family: inherit;
    font-size: var(--haven-font-body-sm);
    font-weight: 500;
    line-height: 1;
    padding: 10px 20px;
    border-radius: var(--haven-radius);
    border: 1.5px solid transparent;
    cursor: pointer;
    transition: background var(--haven-transition), border-color var(--haven-transition), box-shadow var(--haven-transition);
    white-space: nowrap;
  }

  .btn:focus-visible {
    outline: 2px solid var(--haven-primary);
    outline-offset: 2px;
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  /* Primary */
  .btn-primary {
    background: var(--haven-primary);
    color: #ffffff;
  }
  .btn-primary:hover { background: var(--haven-primary-hover); }

  /* Secondary */
  .btn-secondary {
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
  }
  .btn-secondary:hover {
    background: var(--haven-surface);
    border-color: #c8cad4;
  }

  /* Danger */
  .btn-danger {
    background: var(--haven-danger);
    color: var(--haven-bg);
  }
  .btn-danger:hover { background: var(--haven-danger-hover); }

  .btn-danger-outline {
    background: var(--haven-bg);
    color: var(--haven-danger);
    border-color: var(--haven-danger);
  }
  .btn-danger-outline:hover {
    background: var(--haven-danger-bg);
  }

  /* Success */
  .btn-success {
    background: var(--haven-success);
    color: var(--haven-bg);
  }
  .btn-success:hover { background: var(--haven-success-hover); }

  .btn-success-outline {
    background: var(--haven-bg);
    color: var(--haven-success);
    border-color: var(--haven-success);
  }
  .btn-success-outline:hover {
    background: var(--haven-success-bg);
  }

  /* Ghost */
  .btn-ghost {
    background: transparent;
    color: var(--haven-primary);
    border-color: transparent;
  }
  .btn-ghost:hover {
    background: var(--haven-primary-wash);
  }

  /* Icon */
  .btn-icon {
    width: 40px;
    height: 40px;
    padding: 0;
    border-radius: 50%;
    background: var(--haven-surface);
    border-color: var(--haven-border);
    color: var(--haven-text-secondary);
    font-size: 18px;
  }
  .btn-icon:hover {
    background: var(--haven-border);
  }
  .btn-icon-sm {
    width: 32px;
    height: 32px;
    font-size: 15px;
  }

  /* Sizes */
  .btn-sm { font-size: 14px; padding: 7px 14px; }
  .btn-lg { font-size: 18px; padding: 14px 28px; }

  /* === FORM ELEMENTS === */
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 20px;
  }

  .form-field-wide {
    grid-column: 1 / -1;
  }

  .form-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .form-field label {
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-text-secondary);
  }

  .form-field input[type="text"],
  .form-field textarea,
  .form-field select,
  .panel-body-mock input,
  .panel-body-mock select {
    font-family: inherit;
    font-size: var(--haven-font-body-sm);
    padding: 10px 14px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    color: var(--haven-text);
    transition: border-color var(--haven-transition), box-shadow var(--haven-transition);
    line-height: 1.5;
  }

  .form-field input:focus,
  .form-field textarea:focus,
  .form-field select:focus,
  .panel-body-mock input:focus,
  .panel-body-mock select:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .form-field input:disabled,
  .form-field select:disabled {
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    cursor: not-allowed;
  }

  .input-error {
    border-color: var(--haven-danger) !important;
    background: var(--haven-danger-bg) !important;
  }

  .field-error {
    font-size: 14px;
    color: var(--haven-danger);
    font-weight: 500;
  }

  .form-error-box {
    background: var(--haven-danger-bg);
    border: 1px solid var(--haven-danger-border);
    border-radius: var(--haven-radius);
    padding: 16px 20px;
    color: var(--haven-danger);
    font-size: 15px;
    margin-top: 8px;
  }

  .form-error-box strong {
    display: block;
    margin-bottom: 8px;
  }

  .form-error-box ul {
    margin: 0;
    padding-left: 20px;
  }

  .form-error-box li {
    margin-bottom: 4px;
  }

  /* Checkbox */
  .checkbox-label {
    display: flex;
    align-items: center;
    gap: 10px;
    cursor: pointer;
    font-size: var(--haven-font-body-sm);
    font-weight: 500 !important;
    color: var(--haven-text) !important;
  }

  .checkbox-label input[type="checkbox"] {
    width: 20px;
    height: 20px;
    accent-color: var(--haven-primary);
    cursor: pointer;
  }

  /* === BADGES === */
  .badge-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 14px;
    font-weight: 600;
    padding: 5px 14px;
    border-radius: var(--haven-radius-pill);
    border: 1px solid;
    white-space: nowrap;
  }

  .badge-success { color: var(--haven-success); background: var(--haven-success-bg); border-color: var(--haven-success-border); }
  .badge-warning { color: var(--haven-warning); background: var(--haven-warning-bg); border-color: var(--haven-warning-border); }
  .badge-danger  { color: var(--haven-danger);  background: var(--haven-danger-bg);  border-color: var(--haven-danger-border);  }
  .badge-neutral { color: var(--haven-text-secondary); background: var(--haven-surface); border-color: var(--haven-border); }
  .badge-info    { color: var(--haven-info); background: var(--haven-info-bg); border-color: var(--haven-info-border); }

  /* === ACTION PILLS === */
  .action-pill {
    display: inline-block;
    font-size: 13px;
    font-weight: 600;
    padding: 3px 12px;
    border-radius: var(--haven-radius-pill);
  }

  .action-pill-add    { color: var(--haven-success); background: var(--haven-success-bg); }
  .action-pill-update { color: var(--haven-primary); background: var(--haven-primary-tint); }
  .action-pill-delete { color: var(--haven-warning); background: var(--haven-warning-bg); }
  .action-pill-reject { color: var(--haven-danger);  background: var(--haven-danger-bg);  }
  .action-pill-skip   { color: var(--haven-text-muted); background: var(--haven-surface); }

  /* === CHIPS === */
  .chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .chip {
    font-family: inherit;
    font-size: 15px;
    font-weight: 500;
    padding: 8px 18px;
    border-radius: var(--haven-radius-pill);
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .chip:hover {
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .chip-active {
    background: var(--haven-primary-tint);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
    font-weight: 600;
  }

  /* === TABS === */
  .tab-bar {
    display: flex;
    gap: 0;
    border-bottom: 2px solid var(--haven-border);
    margin-bottom: 0;
  }

  .tab {
    font-family: inherit;
    font-size: var(--haven-font-body-sm);
    font-weight: 500;
    padding: 12px 24px;
    border: none;
    background: transparent;
    color: var(--haven-text-muted);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    margin-bottom: -2px;
    transition: color var(--haven-transition), border-color var(--haven-transition);
  }

  .tab:hover {
    color: var(--haven-text-secondary);
  }

  .tab-active {
    color: var(--haven-primary);
    border-bottom-color: var(--haven-primary);
    font-weight: 600;
  }

  .tab-content {
    padding: 24px;
    border: 1px solid var(--haven-border);
    border-top: none;
    border-radius: 0 0 var(--haven-radius-lg) var(--haven-radius-lg);
    background: var(--haven-bg);
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-secondary);
  }

  /* === TABLE === */
  .table-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    margin-bottom: 16px;
    flex-wrap: wrap;
  }

  .table-toolbar-left {
    flex: 1;
    min-width: 200px;
  }

  .table-toolbar-right {
    display: flex;
    gap: 8px;
  }

  .table-search {
    font-family: inherit;
    font-size: 15px;
    padding: 9px 14px;
    border: 1.5px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: var(--haven-bg);
    color: var(--haven-text);
    width: 100%;
    max-width: 320px;
    transition: border-color var(--haven-transition), box-shadow var(--haven-transition);
  }

  .table-search:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .table-wrapper {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    overflow: hidden;
    box-shadow: var(--haven-shadow-sm);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--haven-font-body-sm);
  }

  thead {
    background: var(--haven-surface);
  }

  th {
    text-align: left;
    padding: 14px 16px;
    font-weight: 600;
    font-size: 14px;
    color: var(--haven-text-secondary);
    border-bottom: 1px solid var(--haven-border);
    white-space: nowrap;
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }

  td {
    padding: 14px 16px;
    border-bottom: 1px solid var(--haven-border);
    color: var(--haven-text);
    vertical-align: middle;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  tbody tr:hover {
    background: var(--haven-primary-wash);
  }

  .th-checkbox, .td-checkbox {
    width: 48px;
    text-align: center;
  }

  .td-checkbox input[type="checkbox"],
  .th-checkbox input[type="checkbox"] {
    width: 18px;
    height: 18px;
    accent-color: var(--haven-primary);
    cursor: pointer;
  }

  .td-name {
    font-weight: 600;
  }

  /* Boolean dots (instead of checkboxes in rendered tables) */
  .bool-dot {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  .bool-dot-on { background: var(--haven-success); }
  .bool-dot-off { background: var(--haven-border); }

  /* Status chips (dot + text label in table cells) */
  .status-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 14px;
  }
  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .token-table code {
    font-size: 14px;
    background: var(--haven-surface);
    padding: 2px 8px;
    border-radius: 4px;
    font-family: 'SF Mono', 'Fira Code', Consolas, monospace;
    color: var(--haven-primary);
  }

  /* === SUMMARY CARDS === */
  .summary-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 16px;
  }

  .summary-card {
    padding: 20px;
    border-radius: var(--haven-radius-lg);
    border: 1px solid;
    text-align: center;
  }

  .summary-card-success { background: var(--haven-success-bg); border-color: var(--haven-success-border); }
  .summary-card-warning { background: var(--haven-warning-bg); border-color: var(--haven-warning-border); }
  .summary-card-danger  { background: var(--haven-danger-bg);  border-color: var(--haven-danger-border);  }
  .summary-card-neutral { background: var(--haven-surface); border-color: var(--haven-border); }

  .summary-value {
    display: block;
    font-size: 36px;
    font-weight: 700;
    line-height: 1.1;
    margin-bottom: 6px;
  }

  .summary-card-success .summary-value { color: var(--haven-success); }
  .summary-card-warning .summary-value { color: var(--haven-warning); }
  .summary-card-danger  .summary-value { color: var(--haven-danger); }
  .summary-card-neutral .summary-value { color: var(--haven-text-secondary); }

  .summary-label {
    font-size: 15px;
    font-weight: 500;
    color: var(--haven-text-secondary);
  }

  /* === INFO CARDS === */
  .info-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 16px;
  }

  .info-card {
    padding: 20px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    background: var(--haven-bg);
    box-shadow: var(--haven-shadow-sm);
  }

  .info-card h4 {
    font-size: 14px;
    font-weight: 600;
    color: var(--haven-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin: 0 0 8px;
  }

  .info-card p {
    font-size: var(--haven-font-body);
    font-weight: 500;
    color: var(--haven-text);
    margin: 0;
  }

  /* === TOAST DEMOS === */
  .toast-demos {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .toast-demo {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    padding: 16px 20px;
    border-radius: var(--haven-radius);
    border-left: 4px solid;
    box-shadow: var(--haven-shadow-md);
    background: var(--haven-bg);
  }

  .toast-demo-success { border-left-color: var(--haven-success); }
  .toast-demo-error   { border-left-color: var(--haven-danger); }
  .toast-demo-warning { border-left-color: var(--haven-warning); }
  .toast-demo-info    { border-left-color: var(--haven-info); }

  .toast-icon {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    font-weight: 700;
    flex-shrink: 0;
    color: #ffffff;
  }

  .toast-demo-success .toast-icon { background: var(--haven-success); }
  .toast-demo-error   .toast-icon { background: var(--haven-danger); }
  .toast-demo-warning .toast-icon { background: var(--haven-warning); }
  .toast-demo-info    .toast-icon { background: var(--haven-info); }

  .toast-body strong {
    display: block;
    font-size: 16px;
    color: var(--haven-text);
    margin-bottom: 4px;
  }

  .toast-body p {
    font-size: 15px;
    color: var(--haven-text-secondary);
    margin: 0;
  }

  /* === DIALOG === */
  .dialog-preview {
    display: flex;
    justify-content: center;
    padding: 40px;
    background: rgba(0, 0, 0, 0.04);
    border-radius: var(--haven-radius-lg);
  }

  .dialog-card {
    background: var(--haven-bg);
    border-radius: var(--haven-radius-lg);
    padding: 28px;
    max-width: 420px;
    width: 100%;
    box-shadow: var(--haven-shadow-lg);
  }

  .dialog-card h3 {
    font-size: 20px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0 0 12px;
  }

  .dialog-card p {
    font-size: var(--haven-font-body-sm);
    color: var(--haven-text-secondary);
    margin: 0 0 24px;
    line-height: 1.6;
  }

  .dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  /* === PANEL MOCK === */
  .panel-preview {
    display: flex;
    justify-content: flex-end;
  }

  .panel-mock {
    width: 400px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    box-shadow: var(--haven-shadow-lg);
    background: var(--haven-bg);
    overflow: hidden;
  }

  .panel-header-mock {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid var(--haven-border);
    background: var(--haven-surface);
  }

  .panel-header-mock h3 {
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0;
  }

  .panel-body-mock {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .panel-footer-mock {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    padding-top: 16px;
    border-top: 1px solid var(--haven-border);
  }

  /* === FORM ACTIONS DEMO === */
  .form-actions-demo {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 0;
    border-top: 1px solid var(--haven-border);
    margin-bottom: 16px;
  }
  .form-actions-right {
    display: flex;
    gap: 8px;
  }

  /* === SPACING DEMO === */
  .spacing-demo {
    display: flex;
    gap: 20px;
    align-items: flex-end;
    flex-wrap: wrap;
    margin-bottom: 24px;
  }

  .spacing-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--haven-text-muted);
    font-weight: 600;
  }

  .spacing-box {
    background: var(--haven-primary);
    border-radius: 3px;
  }

  .radius-demo {
    display: flex;
    gap: 20px;
    flex-wrap: wrap;
  }

  .radius-box {
    width: 100px;
    height: 80px;
    border: 2px solid var(--haven-primary);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-primary);
    background: var(--haven-primary-wash);
  }

  .radius-box small {
    font-size: 12px;
    font-weight: 400;
    color: var(--haven-text-muted);
  }

  /* === SHADOW DEMO === */
  .shadow-demo {
    display: flex;
    gap: 24px;
    flex-wrap: wrap;
    padding: 24px 0;
  }

  .shadow-box {
    width: 140px;
    height: 100px;
    background: var(--haven-bg);
    border-radius: var(--haven-radius-lg);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  .shadow-box span {
    font-size: 18px;
    font-weight: 600;
    color: var(--haven-text);
  }

  .shadow-box small {
    font-size: 12px;
    color: var(--haven-text-muted);
  }

  .shadow-sm { box-shadow: var(--haven-shadow-sm); }
  .shadow-md { box-shadow: var(--haven-shadow-md); }
  .shadow-lg { box-shadow: var(--haven-shadow-lg); }

  /* === BULK ACTION BAR === */
  .bulk-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 20px;
    background: var(--haven-primary-tint);
    border: 1px solid var(--haven-primary);
    border-radius: var(--haven-radius);
  }

  .bulk-count {
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-primary);
  }

  .bulk-actions {
    display: flex;
    gap: 8px;
  }

  /* === SECTION NOTE === */
  .section-note {
    font-size: 15px;
    color: var(--haven-text-secondary);
    margin: 0 0 16px;
    line-height: 1.6;
  }

  /* === MEETING COMPACT DESIGN REFERENCE === */
  .meeting-spec-card {
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    padding: 16px;
    margin-bottom: 16px;
  }

  .spec-row {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 6px 0;
    border-bottom: 1px solid var(--haven-border);
  }
  .spec-row:last-child {
    border-bottom: none;
  }

  .spec-sample {
    flex: 0 0 140px;
    color: var(--haven-text);
  }

  .spec-label {
    font-size: 13px;
    color: var(--haven-text-muted);
  }

  .spec-value {
    flex: 0 0 40px;
    font-size: 13px;
    font-weight: 600;
    color: var(--haven-primary);
  }

  .spec-note {
    font-size: 12px;
    color: var(--haven-text-muted);
    margin: 8px 0 0;
  }

  .spacing-scale-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5px 0;
  }

  .spacing-block {
    height: 16px;
    background: var(--haven-primary);
    border-radius: 2px;
    flex-shrink: 0;
  }

  /* === MEETING BUTTON DEMOS (Haven Small size) === */
  .meeting-btn-primary,
  .meeting-btn-secondary,
  .meeting-btn-danger-outline,
  .meeting-btn-ghost,
  .meeting-btn-icon {
    font-size: 14px;
    padding: 7px 14px;
    border-radius: var(--haven-radius);
    cursor: pointer;
    transition: all var(--haven-transition);
    border: 1.5px solid transparent;
  }
  .meeting-btn-primary {
    background: var(--haven-primary);
    color: white;
  }
  .meeting-btn-primary:hover:not(:disabled) {
    background: var(--haven-primary-hover);
  }
  .meeting-btn-primary:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }
  .meeting-btn-secondary {
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
  }
  .meeting-btn-secondary:hover {
    background: var(--haven-surface);
  }
  .meeting-btn-danger-outline {
    background: var(--haven-bg);
    color: var(--haven-danger);
    border-color: var(--haven-danger);
  }
  .meeting-btn-danger-outline:hover {
    background: var(--haven-danger);
    color: white;
  }
  .meeting-btn-ghost {
    background: transparent;
    color: var(--haven-primary);
    padding: 7px 14px;
  }
  .meeting-btn-ghost:hover {
    background: var(--haven-surface);
  }
  .meeting-btn-icon {
    width: 28px;
    height: 28px;
    padding: 0;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--haven-surface);
    color: var(--haven-text-secondary);
    border-color: var(--haven-border);
  }
  .meeting-btn-icon:hover {
    border-color: var(--haven-primary);
    color: var(--haven-primary);
  }

  .meeting-info-strip-demo {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    padding: 4px 8px;
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    font-size: 12px;
    margin-bottom: 6px;
  }
  .strip-item {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }
  .strip-label {
    color: var(--haven-text-muted);
    font-weight: 500;
  }
  .strip-value {
    color: var(--haven-primary);
    font-weight: 600;
  }
  .strip-sep {
    color: var(--haven-border);
  }
  .strip-time {
    color: var(--haven-text-muted);
    font-size: 11px;
  }

  .meeting-result-bar-demo {
    margin: 6px 0;
  }
  .result-count-demo {
    font-size: 14px;
    color: var(--haven-text-muted);
    font-weight: 500;
  }
  .result-count-demo strong {
    font-weight: 600;
    color: var(--haven-primary);
  }

  /* === NARROW FRAMES (Meeting Sidebar Demo) === */
  .narrow-frame {
    border: 2px dashed var(--haven-border);
    border-radius: var(--haven-radius-lg);
    padding: 16px;
    position: relative;
    overflow: hidden;
  }

  .narrow-frame-label {
    position: absolute;
    top: 4px;
    right: 8px;
    font-size: 11px;
    font-weight: 600;
    color: var(--haven-text-muted);
    background: var(--haven-surface);
    padding: 2px 8px;
    border-radius: 4px;
  }

  /* Scrollable tabs for narrow widths */
  .tab-bar-scroll {
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    flex-wrap: nowrap;
    white-space: nowrap;
  }

  .tab-bar-scroll::-webkit-scrollbar {
    height: 3px;
  }

  .tab-bar-scroll::-webkit-scrollbar-thumb {
    background: var(--haven-border);
    border-radius: 2px;
  }

  /* === COMPACT TABLE (Attendance Live) === */
  .compact-table-wrapper {
    box-shadow: none;
  }

  .compact-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }

  .compact-table thead {
    background: var(--haven-surface);
  }

  .compact-table th {
    text-align: left;
    padding: 8px 6px;
    font-weight: 600;
    font-size: 12px;
    color: var(--haven-text-secondary);
    border-bottom: 1px solid var(--haven-border);
    white-space: nowrap;
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }

  .compact-table td {
    padding: 6px 6px;
    border-bottom: 1px solid var(--haven-border);
    color: var(--haven-text);
    vertical-align: middle;
    font-size: 14px;
  }

  .compact-table tbody tr:last-child td {
    border-bottom: none;
  }

  .compact-table tbody tr:hover {
    background: var(--haven-primary-wash);
  }

  .row-missing {
    opacity: 0.55;
  }

  .badge-compact {
    font-size: 12px;
    padding: 2px 8px;
    font-weight: 600;
  }

  .status-chip-compact {
    font-size: 12px;
    gap: 4px;
  }

  .status-chip-compact .status-dot {
    width: 7px;
    height: 7px;
  }

  .waiting-room-pill-demo {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: var(--haven-radius-pill);
    border: 1px solid var(--haven-warning-border);
    background: var(--haven-warning-bg);
    color: var(--haven-warning);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.35;
    white-space: nowrap;
  }

  /* === COMPACT CHIPS === */
  .chip-row-compact {
    gap: 6px;
  }

  .chip-compact {
    font-size: 13px;
    padding: 5px 12px;
  }

  /* === PER-COLUMN FILTERS === */
  .filter-header-row th {
    background: var(--haven-bg);
    padding: 6px 8px;
    border-bottom: 2px solid var(--haven-border);
  }

  .col-filter {
    font-family: inherit;
    font-size: 13px;
    padding: 5px 8px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: var(--haven-bg);
    color: var(--haven-text);
    width: 100%;
    box-sizing: border-box;
    transition: border-color var(--haven-transition), box-shadow var(--haven-transition);
  }

  .col-filter:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 2px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .col-filter::placeholder {
    color: var(--haven-text-muted);
    font-size: 12px;
  }

  /* === DRAGGABLE CHIPS === */
  .chip-draggable {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    font-weight: 500;
    padding: 6px 14px;
    border-radius: var(--haven-radius-pill);
    border: 1.5px solid var(--haven-border);
    background: var(--haven-bg);
    color: var(--haven-text-secondary);
    cursor: pointer;
    transition: all var(--haven-transition);
  }

  .chip-draggable:hover {
    border-color: var(--haven-primary);
  }

  .chip-draggable.chip-active {
    background: var(--haven-primary-tint);
    border-color: var(--haven-primary);
    color: var(--haven-primary);
    font-weight: 600;
  }

  .drag-handle {
    color: var(--haven-text-muted);
    font-size: 12px;
    cursor: grab;
    line-height: 1;
    letter-spacing: -2px;
    opacity: 0.5;
    transition: opacity var(--haven-transition), color var(--haven-transition);
  }

  .chip-draggable:hover .drag-handle {
    opacity: 1;
    color: var(--haven-primary);
  }

  .chip-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .chip-count {
    font-size: 12px;
    opacity: 0.7;
    font-weight: 400;
    margin-left: 2px;
  }

  /* === COLUMN RESIZE HANDLE === */
  .th-resizable {
    position: relative;
  }

  .resize-handle {
    position: absolute;
    right: 0;
    top: 0;
    bottom: 0;
    width: 4px;
    cursor: col-resize;
    background: transparent;
    transition: background var(--haven-transition);
  }

  .resize-handle:hover,
  .resize-handle-hover {
    background: var(--haven-primary);
  }

  /* === CHIP COLLECTION GROUPS === */
  .chip-groups {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .chip-groups-compact {
    gap: 8px;
  }

  .chip-group {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    overflow: hidden;
  }

  .chip-group-compact {
    border-radius: 8px;
  }

  .chip-group-header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: var(--haven-surface);
    border-bottom: 1px solid var(--haven-border);
    font-size: 14px;
  }

  .chip-group-header-compact {
    padding: 5px 10px;
    font-size: 13px;
    gap: 6px;
  }

  .chip-group-drag {
    color: var(--haven-text-muted);
    font-size: 12px;
    cursor: grab;
    letter-spacing: -2px;
    opacity: 0.5;
    transition: opacity var(--haven-transition), color var(--haven-transition);
    line-height: 1;
  }

  .chip-group-header:hover .chip-group-drag {
    opacity: 1;
    color: var(--haven-primary);
  }

  .chip-group-title {
    font-weight: 600;
    color: var(--haven-text-secondary);
    flex: 1;
  }

  .chip-group-count {
    font-size: 12px;
    color: var(--haven-text-muted);
    background: var(--haven-bg);
    padding: 1px 8px;
    border-radius: var(--haven-radius-pill);
    font-weight: 500;
  }
  .chip-group-count-warning {
    background: var(--haven-warning);
    color: white;
  }

  .chip-group-reset {
    font-family: inherit;
    font-size: 14px;
    background: none;
    border: none;
    color: var(--haven-text-muted);
    cursor: pointer;
    padding: 2px 4px;
    border-radius: 4px;
    transition: color var(--haven-transition), background var(--haven-transition);
    line-height: 1;
  }

  .chip-group-reset:hover {
    color: var(--haven-primary);
    background: var(--haven-primary-wash);
  }

  .chip-group-toggle {
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    padding: 3px 10px;
    border-radius: var(--haven-radius-pill);
    border: 1px solid;
    cursor: pointer;
    transition: all var(--haven-transition);
    white-space: nowrap;
  }

  .chip-group-toggle-compact {
    font-size: 11px;
    padding: 2px 8px;
  }

  .chip-group-toggle-on {
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    border-color: var(--haven-primary);
  }

  .chip-group-toggle-on:hover {
    background: var(--haven-primary);
    color: #ffffff;
  }

  .chip-group-toggle-off {
    background: var(--haven-surface);
    color: var(--haven-text-muted);
    border-color: var(--haven-border);
  }

  .chip-group-toggle-off:hover {
    background: var(--haven-border);
    color: var(--haven-text-secondary);
  }

  .chip-group-body {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px;
  }

  .chip-group-body-compact {
    gap: 5px;
    padding: 8px 10px;
  }

  .chip-group-bypassed {
    opacity: 0.6;
  }

  .chip-group-bypassed .chip-group-body {
    opacity: 0.7;
  }

  .chip-bypassed {
    border-color: var(--haven-border) !important;
    background: var(--haven-surface) !important;
    color: var(--haven-text-muted) !important;
    cursor: default;
  }

  /* Small chip variant (standard width collections) */
  .chip-draggable-sm {
    font-size: 13px;
    padding: 4px 10px;
    gap: 5px;
  }

  .chip-draggable-sm .drag-handle {
    font-size: 10px;
  }

  .chip-draggable-sm .chip-dot {
    width: 7px;
    height: 7px;
  }

  .chip-draggable-sm .chip-count {
    font-size: 11px;
  }

  /* Extra-small chip variant (sidebar compact) */
  .chip-draggable-xs {
    font-size: 12px;
    padding: 3px 8px;
    gap: 4px;
  }

  .chip-draggable-xs .drag-handle {
    font-size: 9px;
  }

  .chip-draggable-xs .chip-dot {
    width: 6px;
    height: 6px;
  }

  .chip-draggable-xs .chip-count {
    font-size: 10px;
  }

  /* === TOOLTIPS === */
  .tooltip-demo-row {
    display: flex;
    gap: 32px;
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .tooltip-anchor {
    position: relative;
    display: inline-block;
  }

  .tooltip-anchor-edge-right {
    margin-left: auto;
  }

  .tooltip-mock {
    position: absolute;
    z-index: 10;
    background: #1a1a2e;
    color: #ffffff;
    font-size: 13px;
    font-weight: 400;
    padding: 6px 10px;
    border-radius: 6px;
    white-space: normal;
    box-shadow: var(--haven-shadow-sm);
    pointer-events: none;
    line-height: 1.4;
    max-width: min(420px, calc(100vw - 16px));
    overflow-wrap: anywhere;
  }

  .tooltip-mock::before {
    content: '';
    position: absolute;
    width: 8px;
    height: 8px;
    background: #1a1a2e;
    transform: rotate(45deg);
  }

  .tooltip-mock-bottom {
    top: calc(100% + 10px);
    left: 50%;
    transform: translateX(-50%);
  }

  .tooltip-mock-bottom::before {
    top: -4px;
    left: 50%;
    margin-left: -4px;
  }

  .tooltip-mock-cursor {
    position: absolute;
    top: -8px;
    left: calc(100% + 12px);
  }

  .tooltip-mock-cursor::before {
    left: -4px;
    top: 8px;
  }

  .tooltip-mock-cursor-left {
    top: -8px;
    right: calc(100% + 12px);
  }

  .tooltip-mock-cursor-left::before {
    right: -4px;
    top: 8px;
  }

  .tooltip-mock-wrap {
    width: min(320px, calc(100vw - 16px));
  }

  .td-truncate {
    position: relative;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .truncate-text {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .tooltip-spec-grid {
    margin-top: 12px;
  }

  .tooltip-spec-item {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .tooltip-spec-item small {
    font-size: 13px;
    color: var(--haven-text-muted);
  }

  .tooltip-mock-static {
    display: inline-block;
    background: #1a1a2e;
    color: #ffffff;
    font-size: 13px;
    padding: 6px 10px;
    border-radius: 6px;
    box-shadow: var(--haven-shadow-sm);
    max-width: min(420px, calc(100vw - 16px));
    white-space: normal;
    overflow-wrap: anywhere;
  }

  @media (max-width: 820px) {
    .tooltip-mock {
      max-width: min(280px, calc(100vw - 16px));
    }

    .tooltip-mock-wrap {
      width: min(260px, calc(100vw - 16px));
    }
  }

  /* === CODE BLOCK === */
  .code-block {
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    padding: 16px 20px;
    margin-bottom: 16px;
  }

  .code-block code {
    font-family: 'SF Mono', 'Fira Code', Consolas, monospace;
    font-size: 14px;
    color: var(--haven-text);
    line-height: 1.8;
  }

  /* === DARK MODE PREVIEW === */
  .darkmode-preview {
    margin-top: 12px;
  }

  .darkmode-card {
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-lg);
    padding: 24px;
  }

  .darkmode-card h4 {
    font-size: 16px;
    font-weight: 600;
    color: var(--haven-text);
    margin: 0 0 16px;
  }

  .darkmode-pairs {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .dm-pair {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
  }

  .dm-light, .dm-dark {
    display: inline-block;
    width: 32px;
    height: 24px;
    border-radius: 4px;
    border: 1px solid var(--haven-border);
  }

  .dm-arrow {
    color: var(--haven-text-muted);
    font-size: 16px;
  }

  .dm-label {
    font-family: 'SF Mono', 'Fira Code', Consolas, monospace;
    font-size: 13px;
    color: var(--haven-text-secondary);
  }

  .dm-note {
    font-size: 14px;
    color: var(--haven-text-secondary);
    margin: 16px 0 0;
    line-height: 1.6;
  }

  /* === COLLAPSIBLE FILTER SECTION === */
  .filter-collapse-demo {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    background: #fff;
    overflow: hidden;
  }

  .filter-section-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 14px;
    background: var(--haven-surface);
    border-bottom: 1px solid var(--haven-border);
  }

  .filter-section-bar-compact {
    padding: 6px 10px;
  }

  .filter-section-toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    background: none;
    border: none;
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-text);
    cursor: pointer;
    padding: 0;
  }

  .filter-section-toggle-compact {
    font-size: 13px;
    gap: 6px;
  }

  .filter-toggle-icon {
    font-size: 10px;
    color: var(--haven-text-muted);
    width: 14px;
    text-align: center;
  }

  .filter-section-summary {
    font-weight: 400;
    font-size: 13px;
    color: var(--haven-text-muted);
    margin-left: 8px;
  }

  .filter-section-actions {
    display: flex;
    gap: 4px;
  }

  .filter-groups-container {
    display: flex;
    flex-direction: column;
    gap: 0;
  }

  .filter-groups-compact {
    gap: 0;
  }

  /* Name/Pinyin search row */
  .filter-name-search {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-bottom: 1px solid var(--haven-border);
    background: #fff;
  }

  .filter-name-search-compact {
    padding: 5px 10px;
  }

  .filter-name-label {
    font-size: 13px;
    font-weight: 500;
    color: var(--haven-text-secondary);
    white-space: nowrap;
  }

  .filter-name-input-wrap {
    position: relative;
    flex: 1;
  }

  .filter-name-input {
    width: 100%;
    padding: 5px 28px 5px 10px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: 14px;
    color: var(--haven-text);
    background: #fff;
    outline: none;
    transition: border-color 0.15s ease;
  }

  .filter-name-input:focus {
    border-color: var(--haven-primary);
    box-shadow: 0 0 0 2px rgba(30, 58, 95, 0.12);
  }

  .filter-name-input::placeholder {
    color: var(--haven-text-muted);
  }

  .filter-name-input-compact {
    padding: 3px 24px 3px 8px;
    font-size: 13px;
  }

  .filter-name-clear {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    cursor: pointer;
    font-size: 12px;
    color: var(--haven-text-muted);
    padding: 2px 4px;
    border-radius: 3px;
    line-height: 1;
  }

  .filter-name-clear:hover {
    color: var(--haven-danger);
    background: rgba(185, 28, 28, 0.08);
  }

  .filter-group {
    border-bottom: 1px solid var(--haven-border);
  }

  .filter-group:last-child {
    border-bottom: none;
  }

  .filter-group-bypassed {
    opacity: 0.55;
  }

  .filter-group-header {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 8px 14px;
    background: none;
    border: none;
    cursor: pointer;
    font-size: 14px;
    color: var(--haven-text);
    text-align: left;
    transition: background 0.1s ease;
  }

  .filter-group-header:hover {
    background: var(--haven-primary-tint);
  }

  .filter-group-header-compact {
    padding: 5px 10px;
    font-size: 13px;
    gap: 6px;
  }

  .filter-group-name {
    font-weight: 600;
  }

  .filter-group-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    border-radius: 10px;
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    font-size: 12px;
    font-weight: 600;
  }

  .filter-group-active-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--haven-success);
    margin-left: auto;
  }

  .filter-group-bypassed-label {
    font-size: 12px;
    color: var(--haven-text-muted);
    margin-left: auto;
    font-style: italic;
  }

  .filter-group-body {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 6px 14px 12px;
  }

  .filter-group-body-compact {
    gap: 5px;
    padding: 4px 10px 8px;
  }

  .filter-group-inline {
    border-bottom: 1px solid color-mix(in srgb, var(--haven-border) 50%, transparent);
  }

  /* === DOWNLOAD BAR === */
  .download-bar-demo-container {
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
    overflow: hidden;
    background: #fff;
  }

  .download-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
    background: var(--haven-surface);
    border-bottom: 1px solid var(--haven-border);
    cursor: pointer;
    min-height: 40px;
    transition: background 0.1s ease;
  }

  .download-bar:hover {
    background: var(--haven-primary-tint);
  }

  .download-bar-left {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .download-bar-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--haven-primary);
    color: #fff;
    font-size: 14px;
    font-weight: 700;
  }

  .download-bar-text {
    font-size: 14px;
    color: var(--haven-text);
  }

  .download-bar-spinner {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 2px solid var(--haven-border);
    border-top-color: var(--haven-primary);
    border-radius: 50%;
    animation: opus-spin 0.8s linear infinite;
  }

  @keyframes opus-spin {
    to { transform: rotate(360deg); }
  }

  .download-bar-right {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .download-bar-expand,
  .download-bar-close {
    background: none;
    border: none;
    cursor: pointer;
    font-size: 13px;
    color: var(--haven-text-muted);
    padding: 4px 6px;
    border-radius: 4px;
    line-height: 1;
  }

  .download-bar-expand:hover,
  .download-bar-close:hover {
    background: rgba(0,0,0,0.06);
    color: var(--haven-text);
  }

  /* Download tray expanded */
  .download-tray-expanded {
    display: flex;
    flex-direction: column;
    max-height: 320px;
    overflow-y: auto;
  }

  .download-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    border-bottom: 1px solid color-mix(in srgb, var(--haven-border) 60%, transparent);
    transition: background 0.1s ease;
  }

  .download-item:hover {
    background: var(--haven-primary-tint);
  }

  .download-item:last-of-type {
    border-bottom: none;
  }

  .download-item-done {
    opacity: 0.7;
  }

  .download-item-failed {
    background: #fef2f2;
  }

  .download-item-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    font-size: 14px;
    font-weight: 700;
    flex-shrink: 0;
  }

  .download-item-uploading {
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
    position: relative;
  }

  .download-spinner-ring {
    display: inline-block;
    width: 18px;
    height: 18px;
    border: 2px solid var(--haven-primary-tint);
    border-top-color: var(--haven-primary);
    border-radius: 50%;
    animation: opus-spin 0.8s linear infinite;
  }

  .download-item-ready {
    background: var(--haven-primary);
    color: #fff;
  }

  .download-item-completed {
    background: #dcfce7;
    color: var(--haven-success);
  }

  .download-item-error {
    background: #fee2e2;
    color: var(--haven-danger);
  }

  .download-item-info {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    flex: 1;
  }

  .download-item-name {
    font-size: 14px;
    font-weight: 500;
    color: var(--haven-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .download-item-status {
    font-size: 12px;
    color: var(--haven-text-muted);
  }

  .download-item-status-ready {
    color: var(--haven-primary);
    font-weight: 500;
  }

  .download-item-status-done {
    color: var(--haven-success);
  }

  .download-item-status-error {
    color: var(--haven-danger);
  }

  .download-item-actions {
    display: flex;
    gap: 4px;
    flex-shrink: 0;
  }

  .download-item-remove {
    color: var(--haven-text-muted) !important;
  }

  .download-item-remove:hover {
    color: var(--haven-danger) !important;
  }

  .download-tray-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
    background: var(--haven-surface);
    border-top: 1px solid var(--haven-border);
  }

  .download-tray-count {
    font-size: 13px;
    color: var(--haven-text-muted);
  }

  .download-tray-footer-actions {
    display: flex;
    gap: 6px;
  }

  /* Download entry button in toolbar */
  .download-entry-demo {
    margin-top: 8px;
  }

  .download-entry-toolbar {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 16px;
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
  }

  .download-entry-label,
  .download-entry-note {
    font-size: 13px;
    color: var(--haven-text-muted);
  }

  .download-entry-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    border: 1px solid var(--haven-border);
    background: #fff;
    cursor: pointer;
    transition: background 0.1s ease;
  }

  .download-entry-btn:hover {
    background: var(--haven-primary-tint);
    border-color: var(--haven-primary);
  }

  .download-entry-icon {
    font-size: 16px;
    font-weight: 700;
    color: var(--haven-primary);
  }

  .download-entry-btn-idle .download-entry-icon {
    color: var(--haven-text-muted);
  }

  .download-entry-badge {
    position: absolute;
    top: -5px;
    right: -5px;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    border-radius: 8px;
    background: var(--haven-danger);
    color: #fff;
    font-size: 10px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
  }

  .download-changes-table {
    margin-top: 8px;
  }

  /* === MEETING HEADER DEMO === */
  .meeting-header-demo {
    background: #fff;
    border: 1px solid var(--haven-border);
    border-radius: 0 0 var(--haven-radius) var(--haven-radius);
    overflow: hidden;
  }

  .mh-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 10px;
    background: var(--haven-surface);
    border-bottom: 1px solid var(--haven-border);
    min-height: 28px;
  }

  .mh-app-name {
    font-size: 15px;
    font-weight: 600;
    color: var(--haven-primary);
    letter-spacing: 0.02em;
  }

  .mh-bar-center {
    display: flex;
    align-items: center;
    gap: 5px;
  }

  .mh-connection-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--haven-text-muted);
  }

  .mh-connection-dot.mh-connected {
    background: var(--haven-success);
  }

  .mh-connection-text {
    font-size: 11px;
    color: var(--haven-text-muted);
  }

  .mh-bar-right {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .mh-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border: none;
    background: none;
    color: var(--haven-text-secondary);
    font-size: 13px;
    cursor: pointer;
    border-radius: 5px;
    padding: 0;
    transition: background 0.1s ease;
  }

  .mh-icon-btn:hover {
    background: var(--haven-primary-tint);
    color: var(--haven-primary);
  }

  .mh-lang-btn {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  .mh-tabs {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    border-bottom: 1px solid var(--haven-border);
  }

  .mh-tabs::-webkit-scrollbar {
    display: none;
  }

  .mh-tab {
    flex-shrink: 0;
    padding: 6px 12px;
    font-size: 13px;
    border: none;
    background: none;
    color: var(--haven-text-secondary);
    cursor: pointer;
    white-space: nowrap;
    border-bottom: 2px solid transparent;
    transition: all 0.1s ease;
  }

  .mh-tab:hover {
    color: var(--haven-primary);
    background: var(--haven-primary-tint);
  }

  .mh-tab-active {
    color: var(--haven-primary);
    border-bottom-color: var(--haven-primary);
    font-weight: 600;
  }

  .mh-summary-strip {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 4px 10px;
    background: #fff;
    border-bottom: 1px solid color-mix(in srgb, var(--haven-border) 60%, transparent);
    font-size: 13px;
  }

  .mh-stat {
    display: inline-flex;
    align-items: baseline;
    gap: 2px;
  }

  .mh-stat-num {
    font-weight: 700;
    font-size: 15px;
    font-variant-numeric: tabular-nums;
  }

  .mh-stat-label {
    font-size: 11px;
    color: var(--haven-text-muted);
  }

  .mh-stat-divider {
    color: var(--haven-border);
    font-size: 14px;
  }

  .mh-stat-present { color: var(--haven-success); }
  .mh-stat-missing { color: var(--haven-text-muted); }
  .mh-stat-late { color: var(--haven-warning); }
  .mh-stat-total { color: var(--haven-text); }

  .mh-table-placeholder {
    padding: 0;
  }

  .mh-table-label {
    text-align: center;
    font-size: 12px;
    color: var(--haven-primary);
    background: var(--haven-primary-tint);
    padding: 4px 0;
    border-bottom: 1px solid var(--haven-border);
  }

  .mh-table-mock {
    font-size: 13px;
  }

  .mh-table-row {
    display: grid;
    grid-template-columns: 2ch 1fr auto 4ch;
    gap: 8px;
    padding: 4px 10px;
    border-bottom: 1px solid color-mix(in srgb, var(--haven-border) 50%, transparent);
    align-items: center;
  }

  .mh-table-header-row {
    background: var(--haven-surface);
    font-weight: 600;
    font-size: 12px;
    color: var(--haven-text-secondary);
  }

  /* === LANG TOGGLE DEMO === */
  .lang-toggle-demo {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    padding: 12px 16px;
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius);
  }

  .lang-toggle-label {
    font-size: 13px;
    color: var(--haven-text-muted);
    font-weight: 500;
  }

  .lang-toggle-current {
    font-size: 13px;
    padding: 4px 10px;
    border: 1px solid var(--haven-border);
    background: #fff;
    border-radius: var(--haven-radius-sm);
    color: var(--haven-text-secondary);
    cursor: default;
  }

  .lang-toggle-arrow {
    color: var(--haven-primary);
    font-size: 16px;
  }

  .lang-toggle-note {
    font-size: 12px;
    color: var(--haven-text-muted);
    font-style: italic;
  }

  /* === BREADCRUMB DEMO === */
  .breadcrumb-demo {
    margin-top: 8px;
  }

  .breadcrumb-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    background: var(--haven-surface);
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    font-size: 14px;
  }

  .breadcrumb-link {
    color: var(--haven-primary);
    text-decoration: none;
  }

  .breadcrumb-link:hover {
    text-decoration: underline;
  }

  .breadcrumb-sep {
    color: var(--haven-text-muted);
  }

  .breadcrumb-current {
    color: var(--haven-text);
    font-weight: 500;
  }

  /* === WIDTH RULES TABLE === */
  .width-rules-table {
    margin-top: 8px;
  }

  /* === TITLE COMPARISON === */
  .title-comparison-demo {
    margin-top: 8px;
  }

  .title-compare-row {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .title-compare-item {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: center;
  }

  .title-compare-label {
    font-size: 12px;
    color: var(--haven-text-muted);
    font-weight: 500;
  }

  .title-compare-mock {
    padding: 8px 16px;
    border: 1px solid var(--haven-border);
    border-radius: var(--haven-radius-sm);
    background: #fff;
  }

  .title-compare-old {
    border-color: var(--haven-danger);
    border-style: dashed;
  }

  .title-compare-new {
    border-color: var(--haven-success);
    min-width: 200px;
  }

  .title-compare-arrow {
    font-size: 20px;
    color: var(--haven-primary);
  }

  .title-compare-size {
    font-size: 12px;
    color: var(--haven-text-muted);
  }
</style>
