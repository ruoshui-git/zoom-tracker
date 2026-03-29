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
  import { pickText, uiLanguage } from '../../lib/i18n';

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  let sampleInput = $state('');
  let sampleSelect = $state('option1');
  let sampleChecked = $state(true);
  let sampleDisabledChecked = $state(false);
  let tabActive = $state('tab1');
  let chipSelected = $state<string[]>(['present', 'late']);

  const sampleStatuses = [
    { id: 'present', label: '在场', labelEn: 'Present' },
    { id: 'late', label: '迟到', labelEn: 'Late' },
    { id: 'left-early', label: '早退', labelEn: 'Left Early' },
    { id: 'missing', label: '缺席', labelEn: 'Missing' },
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
    const map: Record<string, { label: string; cls: string }> = {
      'present': { label: t('在场', 'Present'), cls: 'badge-success' },
      'late': { label: t('迟到', 'Late'), cls: 'badge-warning' },
      'left-early': { label: t('早退', 'Left Early'), cls: 'badge-danger' },
      'missing': { label: t('缺席', 'Missing'), cls: 'badge-neutral' },
      'returned': { label: t('返回', 'Returned'), cls: 'badge-info' },
    };
    return map[status] ?? { label: status, cls: 'badge-neutral' };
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
      <button class="btn btn-icon" title="Close">✕</button>
      <button class="btn btn-icon" title="Menu">☰</button>
      <button class="btn btn-icon" title="Refresh">↻</button>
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
      <span class="badge badge-neutral">{t('缺席', 'Missing')}</span>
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
        <button class="btn btn-success btn-sm">+ {t('新增', 'Add')}</button>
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
              <td><span class="badge {st.cls}">{st.label}</span></td>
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
        <span class="summary-label">{t('缺席', 'Missing')}</span>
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
          <tr><td><code>--opus-primary</code></td><td>#1e3a5f</td><td>{t('主按钮、链接、焦点环', 'Primary buttons, links, focus rings')}</td></tr>
          <tr><td><code>--opus-primary-hover</code></td><td>#274b78</td><td>{t('主色悬停', 'Primary hover')}</td></tr>
          <tr><td><code>--opus-primary-tint</code></td><td>#e8eef6</td><td>{t('选中行、激活标签背景', 'Selected rows, active tab bg')}</td></tr>
          <tr><td><code>--opus-success</code></td><td>#15803d</td><td>{t('在场、新增、成功', 'Present, add, success')}</td></tr>
          <tr><td><code>--opus-warning</code></td><td>#b45309</td><td>{t('迟到、注意', 'Late, warning')}</td></tr>
          <tr><td><code>--opus-danger</code></td><td>#b91c1c</td><td>{t('删除、错误、早退', 'Delete, error, left early')}</td></tr>
          <tr><td><code>--opus-info</code></td><td>#0369a1</td><td>{t('信息、返回', 'Info, returned')}</td></tr>
          <tr><td><code>--opus-text</code></td><td>#1a1a2e</td><td>{t('正文文字', 'Body text')}</td></tr>
          <tr><td><code>--opus-text-secondary</code></td><td>#3d3d56</td><td>{t('辅助文字', 'Secondary text')}</td></tr>
          <tr><td><code>--opus-text-muted</code></td><td>#6b7194</td><td>{t('占位符、标签', 'Placeholders, labels')}</td></tr>
          <tr><td><code>--opus-border</code></td><td>#e2e4ec</td><td>{t('边框、分割线', 'Borders, dividers')}</td></tr>
          <tr><td><code>--opus-surface</code></td><td>#f5f5f9</td><td>{t('表头、侧栏背景', 'Table header, sidebar bg')}</td></tr>
          <tr><td><code>--opus-radius-sm</code></td><td>6px</td><td>{t('小元素', 'Small elements')}</td></tr>
          <tr><td><code>--opus-radius</code></td><td>10px</td><td>{t('按钮、输入框、卡片', 'Buttons, inputs, cards')}</td></tr>
          <tr><td><code>--opus-radius-lg</code></td><td>14px</td><td>{t('面板、对话框、表格容器', 'Panels, dialogs, table wrappers')}</td></tr>
          <tr><td><code>--opus-radius-pill</code></td><td>9999px</td><td>{t('状态标签、药丸按钮', 'Status badges, pill buttons')}</td></tr>
          <tr><td><code>--opus-font-body</code></td><td>18px</td><td>{t('正文', 'Body text')}</td></tr>
          <tr><td><code>--opus-font-body-sm</code></td><td>16px</td><td>{t('表格、辅助', 'Tables, secondary')}</td></tr>
          <tr><td><code>--opus-font-caption</code></td><td>13px</td><td>{t('元信息', 'Metadata')}</td></tr>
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
    --opus-primary: #1e3a5f;
    --opus-primary-hover: #274b78;
    --opus-primary-tint: #e8eef6;
    --opus-primary-wash: #f4f7fb;

    --opus-success: #15803d;
    --opus-success-bg: #ecfdf5;
    --opus-success-border: #86efac;
    --opus-warning: #b45309;
    --opus-warning-bg: #fffbeb;
    --opus-warning-border: #fcd34d;
    --opus-danger: #b91c1c;
    --opus-danger-bg: #fef2f2;
    --opus-danger-border: #fca5a5;
    --opus-info: #0369a1;
    --opus-info-bg: #ecfeff;
    --opus-info-border: #67e8f9;

    --opus-text: #1a1a2e;
    --opus-text-secondary: #3d3d56;
    --opus-text-muted: #6b7194;
    --opus-border: #e2e4ec;
    --opus-surface: #f5f5f9;
    --opus-bg: #ffffff;

    --opus-radius-sm: 6px;
    --opus-radius: 10px;
    --opus-radius-lg: 14px;
    --opus-radius-pill: 9999px;

    --opus-shadow-sm: 0 1px 3px rgba(26, 26, 46, 0.06);
    --opus-shadow-md: 0 4px 12px rgba(26, 26, 46, 0.08);
    --opus-shadow-lg: 0 12px 32px rgba(26, 26, 46, 0.12);

    --opus-font-body: 18px;
    --opus-font-body-sm: 16px;
    --opus-font-caption: 13px;

    --opus-transition: 0.15s ease;

    /* === BASE === */
    font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    font-size: var(--opus-font-body);
    line-height: 1.7;
    color: var(--opus-text);
    background: var(--opus-bg);
    max-width: 960px;
    margin: 0 auto;
    padding: 0 24px 64px;
  }

  .opus-demo *, .opus-demo *::before, .opus-demo *::after {
    box-sizing: border-box;
  }

  /* === HERO === */
  .hero {
    background: linear-gradient(135deg, var(--opus-primary) 0%, #2a5080 100%);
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
    border-radius: var(--opus-radius-pill);
    font-size: var(--opus-font-caption);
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
    color: var(--opus-text);
    margin: 0 0 24px;
    padding-bottom: 12px;
    border-bottom: 2px solid var(--opus-border);
  }

  .section h3 {
    font-size: 20px;
    font-weight: 600;
    color: var(--opus-text-secondary);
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
    background: var(--opus-surface);
    border: 1px solid var(--opus-border);
    border-radius: var(--opus-radius-lg);
    padding: 24px;
  }

  .principle-num {
    display: inline-block;
    font-size: 13px;
    font-weight: 700;
    color: var(--opus-primary);
    background: var(--opus-primary-tint);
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
    color: var(--opus-text);
    margin: 0 0 8px;
  }

  .principle-card p {
    font-size: var(--opus-font-body-sm);
    color: var(--opus-text-secondary);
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
    border-radius: var(--opus-radius);
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    color: #ffffff;
    font-size: 13px;
    box-shadow: var(--opus-shadow-sm);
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
    background: var(--opus-surface);
    border: 1px solid var(--opus-border);
    border-radius: var(--opus-radius-lg);
    padding: 24px;
  }

  .type-row {
    display: flex;
    align-items: baseline;
    gap: 24px;
    padding: 14px 0;
    border-bottom: 1px solid var(--opus-border);
  }

  .type-row:last-child {
    border-bottom: none;
  }

  .type-meta {
    flex-shrink: 0;
    width: 160px;
    font-size: var(--opus-font-caption);
    color: var(--opus-text-muted);
    font-family: 'SF Mono', 'Fira Code', monospace;
  }

  .type-h1 { font-size: 36px; font-weight: 700; line-height: 1.2; }
  .type-h2 { font-size: 26px; font-weight: 600; line-height: 1.3; }
  .type-h3 { font-size: 20px; font-weight: 600; line-height: 1.4; }
  .type-body { font-size: 18px; font-weight: 400; line-height: 1.7; }
  .type-body-sm { font-size: 16px; font-weight: 400; line-height: 1.6; }
  .type-caption { font-size: 13px; font-weight: 500; color: var(--opus-text-muted); }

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
    font-size: var(--opus-font-body-sm);
    font-weight: 500;
    line-height: 1;
    padding: 10px 20px;
    border-radius: var(--opus-radius);
    border: 1.5px solid transparent;
    cursor: pointer;
    transition: background var(--opus-transition), border-color var(--opus-transition), box-shadow var(--opus-transition);
    white-space: nowrap;
  }

  .btn:focus-visible {
    outline: 2px solid var(--opus-primary);
    outline-offset: 2px;
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  /* Primary */
  .btn-primary {
    background: var(--opus-primary);
    color: #ffffff;
  }
  .btn-primary:hover { background: var(--opus-primary-hover); }

  /* Secondary */
  .btn-secondary {
    background: var(--opus-bg);
    color: var(--opus-text-secondary);
    border-color: var(--opus-border);
  }
  .btn-secondary:hover {
    background: var(--opus-surface);
    border-color: #c8cad4;
  }

  /* Danger */
  .btn-danger {
    background: var(--opus-danger);
    color: #ffffff;
  }
  .btn-danger:hover { background: #991b1b; }

  .btn-danger-outline {
    background: var(--opus-bg);
    color: var(--opus-danger);
    border-color: var(--opus-danger);
  }
  .btn-danger-outline:hover {
    background: var(--opus-danger-bg);
  }

  /* Success */
  .btn-success {
    background: var(--opus-success);
    color: #ffffff;
  }
  .btn-success:hover { background: #166534; }

  .btn-success-outline {
    background: var(--opus-bg);
    color: var(--opus-success);
    border-color: var(--opus-success);
  }
  .btn-success-outline:hover {
    background: var(--opus-success-bg);
  }

  /* Ghost */
  .btn-ghost {
    background: transparent;
    color: var(--opus-primary);
    border-color: transparent;
  }
  .btn-ghost:hover {
    background: var(--opus-primary-wash);
  }

  /* Icon */
  .btn-icon {
    width: 40px;
    height: 40px;
    padding: 0;
    border-radius: 50%;
    background: var(--opus-surface);
    border-color: var(--opus-border);
    color: var(--opus-text-secondary);
    font-size: 18px;
  }
  .btn-icon:hover {
    background: var(--opus-border);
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
    color: var(--opus-text-secondary);
  }

  .form-field input[type="text"],
  .form-field textarea,
  .form-field select,
  .panel-body-mock input,
  .panel-body-mock select {
    font-family: inherit;
    font-size: var(--opus-font-body-sm);
    padding: 10px 14px;
    border: 1.5px solid var(--opus-border);
    border-radius: var(--opus-radius);
    background: var(--opus-bg);
    color: var(--opus-text);
    transition: border-color var(--opus-transition), box-shadow var(--opus-transition);
    line-height: 1.5;
  }

  .form-field input:focus,
  .form-field textarea:focus,
  .form-field select:focus,
  .panel-body-mock input:focus,
  .panel-body-mock select:focus {
    border-color: var(--opus-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .form-field input:disabled,
  .form-field select:disabled {
    background: var(--opus-surface);
    color: var(--opus-text-muted);
    cursor: not-allowed;
  }

  .input-error {
    border-color: var(--opus-danger) !important;
    background: var(--opus-danger-bg) !important;
  }

  .field-error {
    font-size: 14px;
    color: var(--opus-danger);
    font-weight: 500;
  }

  .form-error-box {
    background: var(--opus-danger-bg);
    border: 1px solid var(--opus-danger-border);
    border-radius: var(--opus-radius);
    padding: 16px 20px;
    color: var(--opus-danger);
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
    font-size: var(--opus-font-body-sm);
    font-weight: 500 !important;
    color: var(--opus-text) !important;
  }

  .checkbox-label input[type="checkbox"] {
    width: 20px;
    height: 20px;
    accent-color: var(--opus-primary);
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
    border-radius: var(--opus-radius-pill);
    border: 1px solid;
    white-space: nowrap;
  }

  .badge-success { color: var(--opus-success); background: var(--opus-success-bg); border-color: var(--opus-success-border); }
  .badge-warning { color: var(--opus-warning); background: var(--opus-warning-bg); border-color: var(--opus-warning-border); }
  .badge-danger  { color: var(--opus-danger);  background: var(--opus-danger-bg);  border-color: var(--opus-danger-border);  }
  .badge-neutral { color: var(--opus-text-secondary); background: var(--opus-surface); border-color: var(--opus-border); }
  .badge-info    { color: var(--opus-info); background: var(--opus-info-bg); border-color: var(--opus-info-border); }

  /* === ACTION PILLS === */
  .action-pill {
    display: inline-block;
    font-size: 13px;
    font-weight: 600;
    padding: 3px 12px;
    border-radius: var(--opus-radius-pill);
  }

  .action-pill-add    { color: var(--opus-success); background: var(--opus-success-bg); }
  .action-pill-update { color: var(--opus-primary); background: var(--opus-primary-tint); }
  .action-pill-delete { color: var(--opus-warning); background: var(--opus-warning-bg); }
  .action-pill-reject { color: var(--opus-danger);  background: var(--opus-danger-bg);  }
  .action-pill-skip   { color: var(--opus-text-muted); background: var(--opus-surface); }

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
    border-radius: var(--opus-radius-pill);
    border: 1.5px solid var(--opus-border);
    background: var(--opus-bg);
    color: var(--opus-text-secondary);
    cursor: pointer;
    transition: all var(--opus-transition);
  }

  .chip:hover {
    border-color: var(--opus-primary);
    color: var(--opus-primary);
  }

  .chip-active {
    background: var(--opus-primary-tint);
    border-color: var(--opus-primary);
    color: var(--opus-primary);
    font-weight: 600;
  }

  /* === TABS === */
  .tab-bar {
    display: flex;
    gap: 0;
    border-bottom: 2px solid var(--opus-border);
    margin-bottom: 0;
  }

  .tab {
    font-family: inherit;
    font-size: var(--opus-font-body-sm);
    font-weight: 500;
    padding: 12px 24px;
    border: none;
    background: transparent;
    color: var(--opus-text-muted);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    margin-bottom: -2px;
    transition: color var(--opus-transition), border-color var(--opus-transition);
  }

  .tab:hover {
    color: var(--opus-text-secondary);
  }

  .tab-active {
    color: var(--opus-primary);
    border-bottom-color: var(--opus-primary);
    font-weight: 600;
  }

  .tab-content {
    padding: 24px;
    border: 1px solid var(--opus-border);
    border-top: none;
    border-radius: 0 0 var(--opus-radius-lg) var(--opus-radius-lg);
    background: var(--opus-bg);
    font-size: var(--opus-font-body-sm);
    color: var(--opus-text-secondary);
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
    border: 1.5px solid var(--opus-border);
    border-radius: var(--opus-radius);
    background: var(--opus-bg);
    color: var(--opus-text);
    width: 100%;
    max-width: 320px;
    transition: border-color var(--opus-transition), box-shadow var(--opus-transition);
  }

  .table-search:focus {
    border-color: var(--opus-primary);
    box-shadow: 0 0 0 3px rgba(30, 58, 95, 0.12);
    outline: none;
  }

  .table-wrapper {
    border: 1px solid var(--opus-border);
    border-radius: var(--opus-radius-lg);
    overflow: hidden;
    box-shadow: var(--opus-shadow-sm);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--opus-font-body-sm);
  }

  thead {
    background: var(--opus-surface);
  }

  th {
    text-align: left;
    padding: 14px 16px;
    font-weight: 600;
    font-size: 14px;
    color: var(--opus-text-secondary);
    border-bottom: 1px solid var(--opus-border);
    white-space: nowrap;
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }

  td {
    padding: 14px 16px;
    border-bottom: 1px solid var(--opus-border);
    color: var(--opus-text);
    vertical-align: middle;
  }

  tbody tr:last-child td {
    border-bottom: none;
  }

  tbody tr:hover {
    background: var(--opus-primary-wash);
  }

  .th-checkbox, .td-checkbox {
    width: 48px;
    text-align: center;
  }

  .td-checkbox input[type="checkbox"],
  .th-checkbox input[type="checkbox"] {
    width: 18px;
    height: 18px;
    accent-color: var(--opus-primary);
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
  .bool-dot-on { background: var(--opus-success); }
  .bool-dot-off { background: var(--opus-border); }

  .token-table code {
    font-size: 14px;
    background: var(--opus-surface);
    padding: 2px 8px;
    border-radius: 4px;
    font-family: 'SF Mono', 'Fira Code', Consolas, monospace;
    color: var(--opus-primary);
  }

  /* === SUMMARY CARDS === */
  .summary-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 16px;
  }

  .summary-card {
    padding: 20px;
    border-radius: var(--opus-radius-lg);
    border: 1px solid;
    text-align: center;
  }

  .summary-card-success { background: var(--opus-success-bg); border-color: var(--opus-success-border); }
  .summary-card-warning { background: var(--opus-warning-bg); border-color: var(--opus-warning-border); }
  .summary-card-danger  { background: var(--opus-danger-bg);  border-color: var(--opus-danger-border);  }
  .summary-card-neutral { background: var(--opus-surface); border-color: var(--opus-border); }

  .summary-value {
    display: block;
    font-size: 36px;
    font-weight: 700;
    line-height: 1.1;
    margin-bottom: 6px;
  }

  .summary-card-success .summary-value { color: var(--opus-success); }
  .summary-card-warning .summary-value { color: var(--opus-warning); }
  .summary-card-danger  .summary-value { color: var(--opus-danger); }
  .summary-card-neutral .summary-value { color: var(--opus-text-secondary); }

  .summary-label {
    font-size: 15px;
    font-weight: 500;
    color: var(--opus-text-secondary);
  }

  /* === INFO CARDS === */
  .info-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 16px;
  }

  .info-card {
    padding: 20px;
    border: 1px solid var(--opus-border);
    border-radius: var(--opus-radius-lg);
    background: var(--opus-bg);
    box-shadow: var(--opus-shadow-sm);
  }

  .info-card h4 {
    font-size: 14px;
    font-weight: 600;
    color: var(--opus-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin: 0 0 8px;
  }

  .info-card p {
    font-size: var(--opus-font-body);
    font-weight: 500;
    color: var(--opus-text);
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
    border-radius: var(--opus-radius);
    border-left: 4px solid;
    box-shadow: var(--opus-shadow-md);
    background: var(--opus-bg);
  }

  .toast-demo-success { border-left-color: var(--opus-success); }
  .toast-demo-error   { border-left-color: var(--opus-danger); }
  .toast-demo-warning { border-left-color: var(--opus-warning); }
  .toast-demo-info    { border-left-color: var(--opus-info); }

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

  .toast-demo-success .toast-icon { background: var(--opus-success); }
  .toast-demo-error   .toast-icon { background: var(--opus-danger); }
  .toast-demo-warning .toast-icon { background: var(--opus-warning); }
  .toast-demo-info    .toast-icon { background: var(--opus-info); }

  .toast-body strong {
    display: block;
    font-size: 16px;
    color: var(--opus-text);
    margin-bottom: 4px;
  }

  .toast-body p {
    font-size: 15px;
    color: var(--opus-text-secondary);
    margin: 0;
  }

  /* === DIALOG === */
  .dialog-preview {
    display: flex;
    justify-content: center;
    padding: 40px;
    background: rgba(0, 0, 0, 0.04);
    border-radius: var(--opus-radius-lg);
  }

  .dialog-card {
    background: var(--opus-bg);
    border-radius: var(--opus-radius-lg);
    padding: 28px;
    max-width: 420px;
    width: 100%;
    box-shadow: var(--opus-shadow-lg);
  }

  .dialog-card h3 {
    font-size: 20px;
    font-weight: 600;
    color: var(--opus-text);
    margin: 0 0 12px;
  }

  .dialog-card p {
    font-size: var(--opus-font-body-sm);
    color: var(--opus-text-secondary);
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
    border: 1px solid var(--opus-border);
    border-radius: var(--opus-radius-lg);
    box-shadow: var(--opus-shadow-lg);
    background: var(--opus-bg);
    overflow: hidden;
  }

  .panel-header-mock {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid var(--opus-border);
    background: var(--opus-surface);
  }

  .panel-header-mock h3 {
    font-size: 18px;
    font-weight: 600;
    color: var(--opus-text);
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
    border-top: 1px solid var(--opus-border);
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
    color: var(--opus-text-muted);
    font-weight: 600;
  }

  .spacing-box {
    background: var(--opus-primary);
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
    border: 2px solid var(--opus-primary);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    font-weight: 600;
    color: var(--opus-primary);
    background: var(--opus-primary-wash);
  }

  .radius-box small {
    font-size: 12px;
    font-weight: 400;
    color: var(--opus-text-muted);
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
    background: var(--opus-bg);
    border-radius: var(--opus-radius-lg);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  .shadow-box span {
    font-size: 18px;
    font-weight: 600;
    color: var(--opus-text);
  }

  .shadow-box small {
    font-size: 12px;
    color: var(--opus-text-muted);
  }

  .shadow-sm { box-shadow: var(--opus-shadow-sm); }
  .shadow-md { box-shadow: var(--opus-shadow-md); }
  .shadow-lg { box-shadow: var(--opus-shadow-lg); }

  /* === BULK ACTION BAR === */
  .bulk-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 20px;
    background: var(--opus-primary-tint);
    border: 1px solid var(--opus-primary);
    border-radius: var(--opus-radius);
  }

  .bulk-count {
    font-size: 15px;
    font-weight: 600;
    color: var(--opus-primary);
  }

  .bulk-actions {
    display: flex;
    gap: 8px;
  }
</style>
