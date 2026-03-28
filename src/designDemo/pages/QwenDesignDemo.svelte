<!--
  Qwen Design System Demo
  Zoom Tracker App
  Authored by: Qwen
  Created: 2026-03-28

  This file showcases the complete design system with consistent styling
  for all UI components. See ../docs/Qwen-DESIGN_SYSTEM_GUIDE.md for the full guide.
-->

<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  // Sample data for demonstration
  const sampleStatuses = [
    { id: 'present', label: '在场', labelEn: 'Present', color: '#059669', bg: '#dcfce7', border: '#86efac' },
    { id: 'late', label: '迟到', labelEn: 'Late', color: '#b45309', bg: '#fef3c7', border: '#fcd34d' },
    { id: 'left-early', label: '早退', labelEn: 'Left Early', color: '#b91c1c', bg: '#fee2e2', border: '#fca5a5' },
    { id: 'missing', label: '缺席', labelEn: 'Missing', color: '#374151', bg: '#f3f4f6', border: '#d1d5db' },
    { id: 'returned', label: '返回', labelEn: 'Returned', color: '#0284c7', bg: '#e0f2fe', border: '#7dd3fc' },
  ];

  const sampleGroups = [
    { id: 'group-a', label: '美国 - 加州', count: 15 },
    { id: 'group-b', label: '中国 - 北京', count: 8 },
    { id: 'group-c', label: '欧洲 - 伦敦', count: 5 },
  ];

  const sampleTableData = [
    { id: 1, name: '张三', pinyin: 'Zhāng Sān', status: 'present', group: '美国 - 加州', active: true },
    { id: 2, name: '李四', pinyin: 'Lǐ Sì', status: 'late', group: '中国 - 北京', active: true },
    { id: 3, name: '王五', pinyin: 'Wáng Wǔ', status: 'left-early', group: '欧洲 - 伦敦', active: false },
    { id: 4, name: '赵六', pinyin: 'Zhào Liù', status: 'missing', group: '美国 - 加州', active: true },
    { id: 5, name: '钱七', pinyin: 'Qián Qī', status: 'returned', group: '中国 - 上海', active: true },
  ];

  let panelOpen = $state(false);
  let toastTrigger = $state(0);
  let selectedIds = $state<Set<number>>(new Set());
  let bulkMode = $state(false);
</script>

<main class="design-system-proposal">
  <header class="demo-header">
    <div class="header-content">
      <div>
        <h1>{t('设计系统提案', 'Design System Proposal')}</h1>
        <p class="subtitle">{t('一致、专业、易读的视觉规范', 'Consistent, professional, and readable visual standards')}</p>
      </div>
      <div class="header-meta">
        <span class="version-badge">v2.0</span>
      </div>
    </div>
  </header>

  <!-- Design Principles -->
  <section class="demo-section principles">
    <h2>{t('设计原则', 'Design Principles')}</h2>
    <div class="principles-grid">
      <div class="principle-card">
        <div class="principle-icon">📏</div>
        <h3>{t('一致性', 'Consistency')}</h3>
        <p>{t('所有组件使用统一的间距、圆角和颜色规范', 'Unified spacing, radius, and color system across all components')}</p>
      </div>
      <div class="principle-card">
        <div class="principle-icon">🔍</div>
        <h3>{t('清晰可读', 'Clarity')}</h3>
        <p>{t('大字体、高对比度，确保信息清晰传达', 'Large fonts and high contrast for clear information delivery')}</p>
      </div>
      <div class="principle-card">
        <div class="principle-icon">⚡</div>
        <h3>{t('专业简洁', 'Professional')}</h3>
        <p>{t('避免过度装饰，注重功能性和专业性', 'Minimal decoration, focus on functionality and professionalism')}</p>
      </div>
      <div class="principle-card">
        <div class="principle-icon">🌐</div>
        <h3>{t('中英双语', 'Bilingual')}</h3>
        <p>{t('中文优先，同时支持英文界面', 'Chinese-first with full English support')}</p>
      </div>
    </div>
  </section>

  <!-- Color System -->
  <section class="demo-section">
    <h2>{t('颜色系统', 'Color System')}</h2>
    
    <div class="color-section">
      <h3>{t('品牌色', 'Brand Colors')}</h3>
      <div class="color-grid">
        <div class="color-card primary">
          <div class="color-preview" style="background: #0b5cab;"></div>
          <div class="color-info">
            <div class="color-name">{t('主色', 'Primary')}</div>
            <code>#0b5cab</code>
            <span class="color-usage">{t('按钮、链接、激活状态', 'Buttons, links, active states')}</span>
          </div>
        </div>
        <div class="color-card primary-hover">
          <div class="color-preview" style="background: #0a4a8a;"></div>
          <div class="color-info">
            <div class="color-name">{t('主色悬停', 'Primary Hover')}</div>
            <code>#0a4a8a</code>
            <span class="color-usage">{t('悬停状态', 'Hover state')}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="color-section">
      <h3>{t('语义色', 'Semantic Colors')}</h3>
      <div class="color-grid">
        <div class="color-card success">
          <div class="color-preview" style="background: #059669;"></div>
          <div class="color-info">
            <div class="color-name">{t('成功', 'Success')}</div>
            <code>#059669</code>
            <span class="color-usage">{t('成功状态、在场', 'Success states, present')}</span>
          </div>
        </div>
        <div class="color-card warning">
          <div class="color-preview" style="background: #f59e0b;"></div>
          <div class="color-info">
            <div class="color-name">{t('警告', 'Warning')}</div>
            <code>#f59e0b</code>
            <span class="color-usage">{t('警告、迟到', 'Warnings, late')}</span>
          </div>
        </div>
        <div class="color-card danger">
          <div class="color-preview" style="background: #dc2626;"></div>
          <div class="color-info">
            <div class="color-name">{t('危险', 'Danger')}</div>
            <code>#dc2626</code>
            <span class="color-usage">{t('删除、早退', 'Delete, left early')}</span>
          </div>
        </div>
        <div class="color-card info">
          <div class="color-preview" style="background: #0284c7;"></div>
          <div class="color-info">
            <div class="color-name">{t('信息', 'Info')}</div>
            <code>#0284c7</code>
            <span class="color-usage">{t('信息提示、返回', 'Info alerts, returned')}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="color-section">
      <h3>{t('中性色', 'Neutral Colors')}</h3>
      <div class="color-grid neutral-grid">
        <div class="color-swatch-item">
          <div class="swatch" style="background: #1f2937;"></div>
          <span class="label">Text Primary</span>
          <code>#1f2937</code>
        </div>
        <div class="color-swatch-item">
          <div class="swatch" style="background: #374151;"></div>
          <span class="label">Text Secondary</span>
          <code>#374151</code>
        </div>
        <div class="color-swatch-item">
          <div class="swatch" style="background: #6b7280;"></div>
          <span class="label">Text Muted</span>
          <code>#6b7280</code>
        </div>
        <div class="color-swatch-item">
          <div class="swatch" style="background: #e5e7eb;"></div>
          <span class="label">Border</span>
          <code>#e5e7eb</code>
        </div>
        <div class="color-swatch-item">
          <div class="swatch" style="background: #f3f4f6;"></div>
          <span class="label">Background Light</span>
          <code>#f3f4f6</code>
        </div>
        <div class="color-swatch-item">
          <div class="swatch" style="background: #ffffff;"></div>
          <span class="label">Background White</span>
          <code>#ffffff</code>
        </div>
      </div>
    </div>
  </section>

  <!-- Typography -->
  <section class="demo-section">
    <h2>{t('字体系统', 'Typography System')}</h2>
    <div class="typography-showcase">
      <div class="type-scale">
        <div class="type-item">
          <span class="type-label">H1</span>
          <h1>{t('页面主标题', 'Page Main Title')}</h1>
          <span class="type-spec">2.5rem / 40px / 600</span>
        </div>
        <div class="type-item">
          <span class="type-label">H2</span>
          <h2>{t('章节标题', 'Section Title')}</h2>
          <span class="type-spec">1.75rem / 28px / 600</span>
        </div>
        <div class="type-item">
          <span class="type-label">H3</span>
          <h3>{t('小节标题', 'Subsection Title')}</h3>
          <span class="type-spec">1.25rem / 20px / 600</span>
        </div>
        <div class="type-item">
          <span class="type-label">Body Large</span>
          <p class="body-large">{t('重要内容使用大字体', 'Large font for important content')}</p>
          <span class="type-spec">1.125rem / 18px / 400</span>
        </div>
        <div class="type-item">
          <span class="type-label">Body</span>
          <p class="body">{t('标准正文字体，用于大部分内容', 'Standard body text for most content')}</p>
          <span class="type-spec">1rem / 16px / 400</span>
        </div>
        <div class="type-item">
          <span class="type-label">Body Small</span>
          <p class="body-small">{t('次要信息和说明文字', 'Secondary and caption text')}</p>
          <span class="type-spec">0.875rem / 14px / 400</span>
        </div>
        <div class="type-item">
          <span class="type-label">Caption</span>
          <p class="caption">{t('标签、提示等小字', 'Labels, hints, and small text')}</p>
          <span class="type-spec">0.75rem / 12px / 500</span>
        </div>
      </div>
    </div>
  </section>

  <!-- Buttons -->
  <section class="demo-section">
    <h2>{t('按钮系统', 'Button System')}</h2>
    
    <div class="button-showcase">
      <div class="button-category">
        <h3>{t('主要按钮', 'Primary Button')}</h3>
        <div class="button-row">
          <button class="btn btn-primary">
            <span class="btn-icon">➕</span>
            {t('新建', 'New')}
          </button>
          <button class="btn btn-primary" disabled>
            {t('禁用状态', 'Disabled')}
          </button>
        </div>
        <p class="button-desc">{t('用于主要操作，如保存、提交、新建', 'For primary actions like save, submit, create')}</p>
      </div>

      <div class="button-category">
        <h3>{t('次要按钮', 'Secondary Button')}</h3>
        <div class="button-row">
          <button class="btn btn-secondary">
            {t('取消', 'Cancel')}
          </button>
          <button class="btn btn-secondary" disabled>
            {t('禁用状态', 'Disabled')}
          </button>
        </div>
        <p class="button-desc">{t('用于次要操作，如取消、关闭', 'For secondary actions like cancel, close')}</p>
      </div>

      <div class="button-category">
        <h3>{t('危险按钮', 'Danger Button')}</h3>
        <div class="button-row">
          <button class="btn btn-danger">
            <span class="btn-icon">🗑️</span>
            {t('删除', 'Delete')}
          </button>
          <button class="btn btn-danger" disabled>
            {t('禁用状态', 'Disabled')}
          </button>
        </div>
        <p class="button-desc">{t('用于破坏性操作，如删除、清除', 'For destructive actions like delete, clear')}</p>
      </div>

      <div class="button-category">
        <h3>{t('警告按钮', 'Warning Button')}</h3>
        <div class="button-row">
          <button class="btn btn-warning">
            <span class="btn-icon">⚠️</span>
            {t('警告', 'Warning')}
          </button>
          <button class="btn btn-warning" disabled>
            {t('禁用状态', 'Disabled')}
          </button>
        </div>
        <p class="button-desc">{t('用于警告性操作', 'For warning actions')}</p>
      </div>

      <div class="button-category">
        <h3>{t('幽灵按钮', 'Ghost Button')}</h3>
        <div class="button-row">
          <button class="btn btn-ghost">
            {t('编辑', 'Edit')}
          </button>
          <button class="btn btn-ghost" disabled>
            {t('禁用', 'Disabled')}
          </button>
        </div>
        <p class="button-desc">{t('用于低优先级操作，如编辑、详情', 'For low-priority actions like edit, details')}</p>
      </div>

      <div class="button-category">
        <h3>{t('图标按钮', 'Icon Button')}</h3>
        <div class="button-row">
          <button class="btn btn-icon" title={t('添加', 'Add')}>➕</button>
          <button class="btn btn-icon" title={t('编辑', 'Edit')}>✏️</button>
          <button class="btn btn-icon" title={t('删除', 'Delete')}>🗑️</button>
          <button class="btn btn-icon" title={t('刷新', 'Refresh')}>🔄</button>
          <button class="btn btn-icon" title={t('设置', 'Settings')}>⚙️</button>
        </div>
        <p class="button-desc">{t('用于工具栏和紧凑布局', 'For toolbars and compact layouts')}</p>
      </div>

      <div class="button-category">
        <h3>{t('尺寸变体', 'Size Variants')}</h3>
        <div class="button-row sizes">
          <button class="btn btn-primary btn-small">{t('小', 'Small')}</button>
          <button class="btn btn-primary">{t('标准', 'Standard')}</button>
          <button class="btn btn-primary btn-large">{t('大', 'Large')}</button>
        </div>
        <p class="button-desc">{t('小：0.375rem 0.75rem | 标准：0.5rem 1rem | 大：0.625rem 1.25rem', 'Small: 0.375rem 0.75rem | Standard: 0.5rem 1rem | Large: 0.625rem 1.25rem')}</p>
      </div>
    </div>
  </section>

  <!-- Form Elements -->
  <section class="demo-section">
    <h2>{t('表单元素', 'Form Elements')}</h2>
    <div class="form-showcase">
      <div class="form-grid">
        <div class="form-group">
          <label for="text-input" class="form-label">{t('文本输入', 'Text Input')}</label>
          <input id="text-input" type="text" class="form-input" placeholder={t('请输入文本', 'Enter text')} />
          <span class="form-help">{t('最多 50 个字符', 'Up to 50 characters')}</span>
        </div>

        <div class="form-group">
          <label for="email-input" class="form-label">{t('邮箱输入', 'Email Input')}</label>
          <input id="email-input" type="email" class="form-input" placeholder="user@example.com" />
        </div>

        <div class="form-group">
          <label for="select-input" class="form-label">{t('选择框', 'Select')}</label>
          <select id="select-input" class="form-select">
            <option value="">{t('请选择', 'Select an option')}</option>
            <option value="option1">{t('选项 1', 'Option 1')}</option>
            <option value="option2">{t('选项 2', 'Option 2')}</option>
            <option value="option3">{t('选项 3', 'Option 3')}</option>
          </select>
        </div>

        <div class="form-group">
          <label for="search-input" class="form-label">{t('搜索输入', 'Search Input')}</label>
          <input id="search-input" type="text" class="form-input search" placeholder={t('搜索...', 'Search...')} />
        </div>

        <div class="form-group">
          <label for="textarea-input" class="form-label">{t('文本区域', 'Textarea')}</label>
          <textarea id="textarea-input" class="form-textarea" rows="3" placeholder={t('请输入多行文本', 'Enter multi-line text')}></textarea>
        </div>

        <div class="form-group">
          <label class="form-label">{t('复选框', 'Checkboxes')}</label>
          <div class="checkbox-group">
            <label class="checkbox-label">
              <input type="checkbox" class="form-checkbox" />
              <span>{t('选项 A', 'Option A')}</span>
            </label>
            <label class="checkbox-label">
              <input type="checkbox" class="form-checkbox" />
              <span>{t('选项 B', 'Option B')}</span>
            </label>
            <label class="checkbox-label">
              <input type="checkbox" class="form-checkbox" checked />
              <span>{t('选项 C (选中)', 'Option C (checked)')}</span>
            </label>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">{t('单选框', 'Radio Buttons')}</label>
          <div class="radio-group">
            <label class="radio-label">
              <input type="radio" name="radio-group" class="form-radio" value="option1" />
              <span>{t('选项 1', 'Option 1')}</span>
            </label>
            <label class="radio-label">
              <input type="radio" name="radio-group" class="form-radio" value="option2" checked />
              <span>{t('选项 2 (选中)', 'Option 2 (selected)')}</span>
            </label>
            <label class="radio-label">
              <input type="radio" name="radio-group" class="form-radio" value="option3" />
              <span>{t('选项 3', 'Option 3')}</span>
            </label>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">{t('开关', 'Toggle Switch')}</label>
          <div class="toggle-group">
            <label class="toggle-label">
              <input type="checkbox" class="toggle-input" />
              <span class="toggle-slider"></span>
              <span>{t('启用功能', 'Enable Feature')}</span>
            </label>
          </div>
        </div>
      </div>

      <div class="form-states">
        <h3>{t('输入框状态', 'Input States')}</h3>
        <div class="state-examples">
          <div class="form-group">
            <label class="form-label">{t('默认状态', 'Default')}</label>
            <input type="text" class="form-input" value="Normal state" />
          </div>
          <div class="form-group">
            <label class="form-label">{t('聚焦状态', 'Focused')}</label>
            <input type="text" class="form-input focused" value="Focused state" />
          </div>
          <div class="form-group">
            <label class="form-label">{t('错误状态', 'Error')}</label>
            <input type="text" class="form-input error" value="Error state" />
            <span class="field-error">{t('请输入有效值', 'Please enter a valid value')}</span>
          </div>
          <div class="form-group">
            <label class="form-label">{t('禁用状态', 'Disabled')}</label>
            <input type="text" class="form-input" disabled value="Disabled state" />
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Status Chips -->
  <section class="demo-section">
    <h2>{t('状态标签', 'Status Chips')}</h2>
    <div class="chips-showcase">
      <div class="chip-category">
        <h3>{t('出席状态', 'Attendance Status')}</h3>
        <div class="chip-row">
          {#each sampleStatuses as status}
            <span class="status-chip" style="background-color: {status.bg}; color: {status.color}; border-color: {status.border};">
              {t(status.label, status.labelEn)}
            </span>
          {/each}
        </div>
      </div>

      <div class="chip-category">
        <h3>{t('筛选标签', 'Filter Chips')}</h3>
        <div class="chip-row">
          {#each sampleGroups as group}
            <button class="filter-chip selected">
              {group.label}
              <span class="chip-count">{group.count}</span>
            </button>
          {/each}
          <button class="filter-chip">
            {t('未分组', 'Ungrouped')}
            <span class="chip-count">3</span>
          </button>
        </div>
      </div>

      <div class="chip-category">
        <h3>{t('信息标签', 'Info Badges')}</h3>
        <div class="chip-row">
          <span class="badge badge-primary">{t('新', 'New')}</span>
          <span class="badge badge-success">{t('已验证', 'Verified')}</span>
          <span class="badge badge-warning">{t('待审核', 'Pending')}</span>
          <span class="badge badge-danger">{t('已过期', 'Expired')}</span>
          <span class="badge badge-neutral">{t('草稿', 'Draft')}</span>
        </div>
      </div>
    </div>
  </section>

  <!-- Tables -->
  <section class="demo-section">
    <h2>{t('数据表格', 'Data Tables')}</h2>
    <div class="table-showcase">
      <div class="table-toolbar">
        <div class="table-title">
          <h3>{t('参会人员', 'Participants')}</h3>
          <span class="count-badge">{sampleTableData.length} {t('人', 'people')}</span>
        </div>
        <div class="table-actions">
          <button class="btn btn-secondary btn-small">
            <span class="btn-icon">📥</span>
            {t('导入', 'Import')}
          </button>
          <button class="btn btn-secondary btn-small">
            <span class="btn-icon">📤</span>
            {t('导出', 'Export')}
          </button>
          <button class="btn btn-primary btn-small">
            <span class="btn-icon">➕</span>
            {t('添加', 'Add')}
          </button>
        </div>
      </div>

      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th class="checkbox-cell" style="width: 2.5rem;">
                <input type="checkbox" class="form-checkbox" />
              </th>
              <th style="width: 4rem;">{t('ID', 'ID')}</th>
              <th>{t('姓名', 'Name')}</th>
              <th>{t('拼音', 'Pinyin')}</th>
              <th>{t('状态', 'Status')}</th>
              <th>{t('分组', 'Group')}</th>
              <th class="checkbox-cell">{t('启用', 'Active')}</th>
              <th class="action-cell">{t('操作', 'Actions')}</th>
            </tr>
          </thead>
          <tbody>
            {#each sampleTableData as row}
            {@const status = sampleStatuses.find(s => s.id === row.status)}
              <tr class="data-row">
                <td class="checkbox-cell">
                  <input type="checkbox" class="form-checkbox" />
                </td>
                <td class="text-mono">{row.id}</td>
                <td>
                  <div class="name-cell">
                    <span class="name-primary">{row.name}</span>
                  </div>
                </td>
                <td class="text-secondary">{row.pinyin}</td>
                <td>
                  {#if status}
                    <span class="status-chip compact" style="background-color: {status.bg}; color: {status.color}; border-color: {status.border};">
                      {t(status.label, status.labelEn)}
                    </span>
                  {/if}
                </td>
                <td>{row.group}</td>
                <td class="checkbox-cell">
                  <input type="checkbox" class="boolean-checkbox" checked={row.active} disabled />
                </td>
                <td class="action-cell">
                  <button class="btn btn-ghost btn-small">{t('编辑', 'Edit')}</button>
                  <button class="btn btn-danger btn-small">{t('删除', 'Delete')}</button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- Cards -->
  <section class="demo-section">
    <h2>{t('卡片和面板', 'Cards & Panels')}</h2>
    <div class="cards-showcase">
      <div class="card-grid">
        <div class="card">
          <div class="card-header">
            <h3>{t('信息卡片', 'Info Card')}</h3>
          </div>
          <div class="card-content">
            <p>{t('标准卡片组件，用于显示相关信息。支持标题、内容和操作区域。', 'Standard card component for displaying related information. Supports header, content, and action areas.')}</p>
          </div>
          <div class="card-actions">
            <button class="btn btn-ghost btn-small">{t('取消', 'Cancel')}</button>
            <button class="btn btn-primary btn-small">{t('确认', 'Confirm')}</button>
          </div>
        </div>

        <div class="card card-warning">
          <div class="card-header">
            <h3>
              <span class="card-icon">⚠️</span>
              {t('警告卡片', 'Warning Card')}
            </h3>
          </div>
          <div class="card-content">
            <p>{t('用于显示重要提醒或警告信息。黄色背景突出显示。', 'For displaying important reminders or warnings. Highlighted with yellow background.')}</p>
          </div>
          <div class="card-actions">
            <button class="btn btn-ghost btn-small">{t('稍后', 'Later')}</button>
            <button class="btn btn-warning btn-small">{t('知道了', 'Got It')}</button>
          </div>
        </div>

        <div class="card card-error">
          <div class="card-header">
            <h3>
              <span class="card-icon">❌</span>
              {t('错误卡片', 'Error Card')}
            </h3>
          </div>
          <div class="card-content">
            <p>{t('用于显示错误或失败信息。红色背景表示需要立即关注。', 'For displaying error or failure information. Red background indicates immediate attention needed.')}</p>
          </div>
          <div class="card-actions">
            <button class="btn btn-ghost btn-small">{t('关闭', 'Close')}</button>
            <button class="btn btn-danger btn-small">{t('重试', 'Retry')}</button>
          </div>
        </div>

        <div class="card card-success">
          <div class="card-header">
            <h3>
              <span class="card-icon">✓</span>
              {t('成功卡片', 'Success Card')}
            </h3>
          </div>
          <div class="card-content">
            <p>{t('用于显示成功或完成状态。绿色背景传达积极反馈。', 'For displaying success or completion status. Green background conveys positive feedback.')}</p>
          </div>
          <div class="card-actions">
            <button class="btn btn-primary btn-small">{t('继续', 'Continue')}</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Notifications -->
  <section class="demo-section">
    <h2>{t('通知和提示', 'Notifications & Alerts')}</h2>
    
    <div class="notification-showcase">
      <h3>{t('Toast 通知', 'Toast Notifications')}</h3>
      <div class="toast-examples">
        <div class="toast toast-success">
          <span class="toast-icon">✓</span>
          <span class="toast-message">{t('操作成功完成！', 'Operation completed successfully!')}</span>
        </div>

        <div class="toast toast-error">
          <span class="toast-icon">✕</span>
          <span class="toast-message">{t('操作失败，请重试。', 'Operation failed, please try again.')}</span>
        </div>

        <div class="toast toast-warning">
          <span class="toast-icon">⚠</span>
          <span class="toast-message">{t('请注意此重要提醒。', 'Please note this important reminder.')}</span>
        </div>

        <div class="toast toast-info">
          <span class="toast-icon">ℹ</span>
          <span class="toast-message">{t('这是信息性通知。', 'This is an informational notification.')}</span>
        </div>
      </div>

      <h3>{t('行内提示', 'Inline Alerts')}</h3>
      <div class="alert-examples">
        <div class="alert alert-success">
          <span class="alert-icon">✓</span>
          <div class="alert-content">
            <strong>{t('成功！', 'Success!')}</strong>
            <span>{t('您的更改已保存。', 'Your changes have been saved.')}</span>
          </div>
        </div>

        <div class="alert alert-warning">
          <span class="alert-icon">⚠</span>
          <div class="alert-content">
            <strong>{t('注意', 'Note')}</strong>
            <span>{t('此操作不可撤销，请确认后再继续。', 'This action cannot be undone. Please confirm before continuing.')}</span>
          </div>
        </div>

        <div class="alert alert-error">
          <span class="alert-icon">✕</span>
          <div class="alert-content">
            <strong>{t('错误', 'Error')}</strong>
            <span>{t('连接失败，请检查网络设置。', 'Connection failed. Please check network settings.')}</span>
          </div>
        </div>

        <div class="alert alert-info">
          <span class="alert-icon">ℹ</span>
          <div class="alert-content">
            <strong>{t('提示', 'Tip')}</strong>
            <span>{t('按 Ctrl+S 可快速保存。', 'Press Ctrl+S to save quickly.')}</span>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Spacing System -->
  <section class="demo-section">
    <h2>{t('间距系统', 'Spacing System')}</h2>
    <div class="spacing-showcase">
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 0.25rem;"></div>
        <span>0.25rem (4px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 0.5rem;"></div>
        <span>0.5rem (8px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 0.75rem;"></div>
        <span>0.75rem (12px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 1rem;"></div>
        <span>1rem (16px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 1.5rem;"></div>
        <span>1.5rem (24px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 2rem;"></div>
        <span>2rem (32px)</span>
      </div>
    </div>
  </section>

  <!-- Border Radius -->
  <section class="demo-section">
    <h2>{t('圆角系统', 'Border Radius System')}</h2>
    <div class="radius-showcase">
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 4px;"></div>
        <span>4px (小)</span>
      </div>
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 6px;"></div>
        <span>6px (中)</span>
      </div>
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 8px;"></div>
        <span>8px (大)</span>
      </div>
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 12px;"></div>
        <span>12px (卡片)</span>
      </div>
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 9999px;"></div>
        <span>9999px (胶囊)</span>
      </div>
    </div>
  </section>
</main>

<style>
  /* ============================================
     DESIGN SYSTEM PROPOSAL STYLES
     Zoom Tracker App - Consistent Visual Guide
     ============================================ */

  /* CSS Custom Properties (Design Tokens) */
  :global(.design-system-proposal) {
    /* Colors - Brand */
    --color-primary: #0b5cab;
    --color-primary-hover: #0a4a8a;
    --color-primary-light: #e8f1ff;
    
    /* Colors - Semantic */
    --color-success: #059669;
    --color-success-bg: #dcfce7;
    --color-success-border: #86efac;
    --color-warning: #f59e0b;
    --color-warning-bg: #fef3c7;
    --color-warning-border: #fcd34d;
    --color-danger: #dc2626;
    --color-danger-bg: #fee2e2;
    --color-danger-border: #fca5a5;
    --color-info: #0284c7;
    --color-info-bg: #e0f2fe;
    --color-info-border: #7dd3fc;
    
    /* Colors - Neutral */
    --color-text-primary: #1f2937;
    --color-text-secondary: #374151;
    --color-text-muted: #6b7280;
    --color-border: #e5e7eb;
    --color-border-light: #f3f4f6;
    --color-bg-white: #ffffff;
    --color-bg-off-white: #f8fafc;
    --color-bg-light: #f3f4f6;
    
    /* Typography */
    --font-size-xs: 0.75rem;    /* 12px */
    --font-size-sm: 0.875rem;   /* 14px */
    --font-size-base: 1rem;     /* 16px */
    --font-size-lg: 1.125rem;   /* 18px */
    --font-size-xl: 1.25rem;    /* 20px */
    --font-size-2xl: 1.5rem;    /* 24px */
    --font-size-3xl: 1.75rem;   /* 28px */
    --font-size-4xl: 2.25rem;   /* 36px */
    --font-size-5xl: 2.5rem;    /* 40px */
    
    /* Font Weights */
    --font-weight-normal: 400;
    --font-weight-medium: 500;
    --font-weight-semibold: 600;
    --font-weight-bold: 700;
    
    /* Spacing Scale */
    --space-1: 0.25rem;   /* 4px */
    --space-2: 0.5rem;    /* 8px */
    --space-3: 0.75rem;   /* 12px */
    --space-4: 1rem;      /* 16px */
    --space-5: 1.25rem;   /* 20px */
    --space-6: 1.5rem;    /* 24px */
    --space-8: 2rem;      /* 32px */
    --space-10: 2.5rem;   /* 40px */
    --space-12: 3rem;     /* 48px */
    
    /* Border Radius */
    --radius-sm: 4px;
    --radius-md: 6px;
    --radius-lg: 8px;
    --radius-xl: 12px;
    --radius-2xl: 16px;
    --radius-full: 9999px;
    
    /* Shadows */
    --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
    --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
  }

  /* Base Styles */
  .design-system-proposal {
    max-width: 1400px;
    margin: 0 auto;
    padding: var(--space-8);
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans SC', sans-serif;
    line-height: 1.6;
    color: var(--color-text-primary);
    background: var(--color-bg-white);
  }

  /* Header */
  .demo-header {
    margin-bottom: var(--space-12);
    padding-bottom: var(--space-8);
    border-bottom: 2px solid var(--color-border);
  }

  .header-content {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: var(--space-6);
  }

  .demo-header h1 {
    font-size: var(--font-size-5xl);
    font-weight: var(--font-weight-semibold);
    margin: 0 0 var(--space-2) 0;
    color: var(--color-text-primary);
    line-height: 1.2;
  }

  .subtitle {
    font-size: var(--font-size-xl);
    color: var(--color-text-secondary);
    margin: 0;
  }

  .version-badge {
    display: inline-block;
    padding: var(--space-1) var(--space-3);
    background: var(--color-primary-light);
    color: var(--color-primary);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-semibold);
    border-radius: var(--radius-full);
  }

  /* Sections */
  .demo-section {
    margin-bottom: var(--space-12);
  }

  .demo-section h2 {
    font-size: var(--font-size-3xl);
    font-weight: var(--font-weight-semibold);
    margin: 0 0 var(--space-6) 0;
    color: var(--color-text-primary);
    padding-bottom: var(--space-3);
    border-bottom: 2px solid var(--color-border);
  }

  .demo-section h3 {
    font-size: var(--font-size-xl);
    font-weight: var(--font-weight-semibold);
    margin: 0 0 var(--space-4) 0;
    color: var(--color-text-secondary);
  }

  /* Design Principles */
  .principles-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: var(--space-6);
  }

  .principle-card {
    padding: var(--space-6);
    background: var(--color-bg-off-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
    text-align: center;
  }

  .principle-icon {
    font-size: 3rem;
    margin-bottom: var(--space-4);
  }

  .principle-card h3 {
    font-size: var(--font-size-lg);
    margin: 0 0 var(--space-2) 0;
  }

  .principle-card p {
    font-size: var(--font-size-sm);
    color: var(--color-text-secondary);
    margin: 0;
  }

  /* Color System */
  .color-section {
    margin-bottom: var(--space-8);
  }

  .color-section h3 {
    font-size: var(--font-size-lg);
    margin-bottom: var(--space-4);
    color: var(--color-text-secondary);
  }

  .color-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--space-4);
    margin-bottom: var(--space-6);
  }

  .color-card {
    display: flex;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
    background: var(--color-bg-white);
  }

  .color-preview {
    width: 80px;
    min-height: 80px;
  }

  .color-info {
    padding: var(--space-3);
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .color-name {
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
  }

  .color-info code {
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
    font-family: 'Monaco', 'Consolas', monospace;
  }

  .color-usage {
    font-size: var(--font-size-xs);
    color: var(--color-text-secondary);
  }

  .neutral-grid {
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  }

  .color-swatch-item {
    text-align: center;
  }

  .swatch {
    width: 60px;
    height: 60px;
    border-radius: var(--radius-lg);
    border: 1px solid var(--color-border);
    margin: 0 auto var(--space-2);
  }

  .color-swatch-item .label {
    display: block;
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-secondary);
  }

  .color-swatch-item code {
    display: block;
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
    font-family: 'Monaco', 'Consolas', monospace;
  }

  /* Typography */
  .typography-showcase {
    background: var(--color-bg-off-white);
    padding: var(--space-6);
    border-radius: var(--radius-xl);
    border: 1px solid var(--color-border);
  }

  .type-scale {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }

  .type-item {
    padding: var(--space-4);
    background: var(--color-bg-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
  }

  .type-label {
    display: inline-block;
    padding: var(--space-1) var(--space-2);
    background: var(--color-primary-light);
    color: var(--color-primary);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-semibold);
    border-radius: var(--radius-sm);
    margin-bottom: var(--space-2);
  }

  .type-item h1,
  .type-item h2,
  .type-item h3,
  .type-item p {
    margin: 0 0 var(--space-2) 0;
  }

  .type-item h1 { font-size: var(--font-size-5xl); }
  .type-item h2 { font-size: var(--font-size-3xl); }
  .type-item h3 { font-size: var(--font-size-xl); }
  .body-large { font-size: var(--font-size-lg); }
  .body { font-size: var(--font-size-base); }
  .body-small { font-size: var(--font-size-sm); }
  .caption { font-size: var(--font-size-xs); }

  .type-spec {
    display: block;
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
    font-family: 'Monaco', 'Consolas', monospace;
  }

  /* Buttons */
  .button-showcase {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }

  .button-category {
    padding: var(--space-6);
    background: var(--color-bg-off-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
  }

  .button-category h3 {
    margin-bottom: var(--space-4);
  }

  .button-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }

  .button-row.sizes {
    align-items: center;
  }

  .button-desc {
    font-size: var(--font-size-sm);
    color: var(--color-text-secondary);
    margin: 0;
  }

  /* Button Base */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-4);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
    font-family: inherit;
    line-height: 1.5;
    text-decoration: none;
    white-space: nowrap;
    border: 1px solid transparent;
    border-radius: var(--radius-md);
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .btn-icon {
    font-size: 1em;
    line-height: 1;
  }

  /* Button Variants */
  .btn-primary {
    background: var(--color-primary);
    color: #ffffff;
    border-color: var(--color-primary);
  }

  .btn-primary:hover:not(:disabled) {
    background: var(--color-primary-hover);
    border-color: var(--color-primary-hover);
  }

  .btn-secondary {
    background: var(--color-bg-white);
    color: var(--color-text-primary);
    border-color: var(--color-border);
  }

  .btn-secondary:hover:not(:disabled) {
    background: var(--color-bg-light);
    border-color: var(--color-text-muted);
  }

  .btn-danger {
    background: var(--color-danger);
    color: #ffffff;
    border-color: var(--color-danger);
  }

  .btn-danger:hover:not(:disabled) {
    background: #b91c1c;
    border-color: #b91c1c;
  }

  .btn-warning {
    background: var(--color-warning);
    color: #ffffff;
    border-color: var(--color-warning);
  }

  .btn-warning:hover:not(:disabled) {
    background: #d97706;
    border-color: #d97706;
  }

  .btn-ghost {
    background: transparent;
    color: var(--color-text-secondary);
    border-color: transparent;
  }

  .btn-ghost:hover:not(:disabled) {
    background: var(--color-bg-light);
  }

  .btn-icon {
    width: 2.25rem;
    height: 2.25rem;
    padding: 0;
    border-radius: var(--radius-md);
  }

  /* Button Sizes */
  .btn-small {
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-xs);
  }

  .btn-large {
    padding: var(--space-2) var(--space-5);
    font-size: var(--font-size-base);
  }

  /* Forms */
  .form-showcase {
    display: grid;
    gap: var(--space-8);
  }

  .form-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: var(--space-6);
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .form-label {
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
  }

  .form-input,
  .form-select,
  .form-textarea {
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-base);
    font-family: inherit;
    color: var(--color-text-primary);
    background: var(--color-bg-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    transition: all 0.15s ease;
  }

  .form-input:focus,
  .form-select:focus,
  .form-textarea:focus {
    outline: none;
    border-color: var(--color-primary);
    box-shadow: 0 0 0 3px var(--color-primary-light);
  }

  .form-input.error {
    border-color: var(--color-danger);
  }

  .form-input.error:focus {
    box-shadow: 0 0 0 3px var(--color-danger-bg);
  }

  .form-input.focused {
    border-color: var(--color-primary);
    box-shadow: 0 0 0 3px var(--color-primary-light);
  }

  .form-help {
    font-size: var(--font-size-xs);
    color: var(--color-text-muted);
  }

  .field-error {
    font-size: var(--font-size-xs);
    color: var(--color-danger);
  }

  .checkbox-group,
  .radio-group {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .checkbox-label,
  .radio-label {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--font-size-base);
    color: var(--color-text-primary);
    cursor: pointer;
  }

  .form-checkbox,
  .form-radio {
    width: 1.125rem;
    height: 1.125rem;
    cursor: pointer;
    accent-color: var(--color-primary);
  }

  .boolean-checkbox {
    width: 1.25rem;
    height: 1.25rem;
    cursor: not-allowed;
    accent-color: var(--color-success);
  }

  /* Toggle Switch */
  .toggle-group {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .toggle-label {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    cursor: pointer;
  }

  .toggle-input {
    display: none;
  }

  .toggle-slider {
    position: relative;
    width: 48px;
    height: 26px;
    background: var(--color-border);
    border-radius: var(--radius-full);
    transition: all 0.2s ease;
    flex-shrink: 0;
  }

  .toggle-slider::before {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 20px;
    height: 20px;
    background: #ffffff;
    border-radius: 50%;
    box-shadow: var(--shadow-md);
    transition: all 0.2s ease;
  }

  .toggle-input:checked + .toggle-slider {
    background: var(--color-primary);
  }

  .toggle-input:checked + .toggle-slider::before {
    transform: translateX(22px);
  }

  /* Form States */
  .form-states {
    padding: var(--space-6);
    background: var(--color-bg-off-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
  }

  .state-examples {
    display: grid;
    gap: var(--space-4);
  }

  /* Chips */
  .chips-showcase {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }

  .chip-category {
    padding: var(--space-6);
    background: var(--color-bg-off-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
  }

  .chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .status-chip {
    display: inline-flex;
    align-items: center;
    padding: var(--space-1) var(--space-3);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
    border-radius: var(--radius-full);
    border: 1px solid;
    white-space: nowrap;
  }

  .status-chip.compact {
    font-size: var(--font-size-xs);
    padding: var(--space-05, 0.2rem) var(--space-2);
  }

  .filter-chip {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-medium);
    background: var(--color-bg-white);
    color: var(--color-text-secondary);
    border: 2px solid var(--color-border);
    border-radius: var(--radius-full);
    cursor: pointer;
    transition: all 0.15s ease;
  }

  .filter-chip:hover {
    border-color: var(--color-text-muted);
    background: var(--color-bg-light);
  }

  .filter-chip.selected {
    border-color: var(--color-primary);
    background: var(--color-primary-light);
    color: var(--color-primary);
  }

  .chip-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.25rem;
    height: 1.25rem;
    padding: 0 var(--space-1);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-semibold);
    background: rgba(0, 0, 0, 0.08);
    border-radius: var(--radius-full);
  }

  .filter-chip.selected .chip-count {
    background: var(--color-primary);
    color: #ffffff;
  }

  /* Badges */
  .badge {
    display: inline-flex;
    align-items: center;
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-semibold);
    border-radius: var(--radius-md);
  }

  .badge-primary {
    background: var(--color-primary-light);
    color: var(--color-primary);
  }

  .badge-success {
    background: var(--color-success-bg);
    color: var(--color-success);
  }

  .badge-warning {
    background: var(--color-warning-bg);
    color: #92400e;
  }

  .badge-danger {
    background: var(--color-danger-bg);
    color: var(--color-danger);
  }

  .badge-neutral {
    background: var(--color-bg-light);
    color: var(--color-text-secondary);
  }

  /* Tables */
  .table-showcase {
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
    overflow: hidden;
    background: var(--color-bg-white);
  }

  .table-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: var(--space-4) var(--space-6);
    background: var(--color-bg-off-white);
    border-bottom: 1px solid var(--color-border);
  }

  .table-title {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }

  .table-title h3 {
    margin: 0;
    font-size: var(--font-size-lg);
  }

  .count-badge {
    display: inline-flex;
    align-items: center;
    padding: var(--space-1) var(--space-2);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-semibold);
    background: var(--color-bg-light);
    color: var(--color-text-secondary);
    border-radius: var(--radius-full);
  }

  .table-actions {
    display: flex;
    gap: var(--space-2);
  }

  .table-wrapper {
    overflow-x: auto;
  }

  .data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--font-size-base);
  }

  .data-table th,
  .data-table td {
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--color-border);
    text-align: left;
    vertical-align: middle;
  }

  .data-table th {
    background: var(--color-bg-off-white);
    font-weight: var(--font-weight-semibold);
    color: var(--color-text-primary);
    position: sticky;
    top: 0;
  }

  .data-table .checkbox-cell {
    text-align: center;
  }

  .data-table .text-mono {
    font-family: 'Monaco', 'Consolas', monospace;
    color: var(--color-text-secondary);
  }

  .data-table .text-secondary {
    color: var(--color-text-secondary);
  }

  .name-cell {
    display: flex;
    flex-direction: column;
    gap: var(--space-05, 0.125rem);
  }

  .name-primary {
    font-weight: var(--font-weight-medium);
    color: var(--color-text-primary);
  }

  .data-row:hover {
    background: var(--color-bg-light);
  }

  .action-cell {
    display: flex;
    gap: var(--space-2);
  }

  /* Cards */
  .cards-showcase {
    padding: var(--space-4);
    background: var(--color-bg-off-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
  }

  .card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: var(--space-6);
  }

  .card {
    background: var(--color-bg-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
    overflow: hidden;
  }

  .card-header {
    padding: var(--space-4) var(--space-5);
    border-bottom: 1px solid var(--color-border);
  }

  .card-header h3 {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
    font-size: var(--font-size-lg);
  }

  .card-icon {
    font-size: 1.25rem;
  }

  .card-content {
    padding: var(--space-5);
  }

  .card-content p {
    margin: 0;
    color: var(--color-text-secondary);
    line-height: 1.6;
  }

  .card-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    padding: var(--space-4) var(--space-5);
    background: var(--color-bg-off-white);
    border-top: 1px solid var(--color-border);
  }

  .card-warning {
    border-color: var(--color-warning-border);
  }

  .card-warning .card-header {
    background: var(--color-warning-bg);
    border-bottom-color: var(--color-warning-border);
  }

  .card-error {
    border-color: var(--color-danger-border);
  }

  .card-error .card-header {
    background: var(--color-danger-bg);
    border-bottom-color: var(--color-danger-border);
  }

  .card-success {
    border-color: var(--color-success-border);
  }

  .card-success .card-header {
    background: var(--color-success-bg);
    border-bottom-color: var(--color-success-border);
  }

  /* Notifications */
  .notification-showcase {
    padding: var(--space-6);
    background: var(--color-bg-off-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
  }

  .notification-showcase h3 {
    margin-top: var(--space-6);
  }

  .toast-examples,
  .alert-examples {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }

  .toast {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    background: var(--color-bg-white);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    border-left: 4px solid;
  }

  .toast-icon {
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    font-size: var(--font-size-base);
    font-weight: var(--font-weight-bold);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .toast-message {
    flex: 1;
    font-size: var(--font-size-sm);
    color: var(--color-text-primary);
  }

  .toast-success { border-left-color: var(--color-success); }
  .toast-success .toast-icon { color: var(--color-success); }

  .toast-error { border-left-color: var(--color-danger); }
  .toast-error .toast-icon { color: var(--color-danger); }

  .toast-warning { border-left-color: var(--color-warning); }
  .toast-warning .toast-icon { color: #92400e; }

  .toast-info { border-left-color: var(--color-primary); }
  .toast-info .toast-icon { color: var(--color-primary); }

  .alert {
    display: flex;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-lg);
    border: 1px solid;
  }

  .alert-icon {
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    font-size: var(--font-size-lg);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .alert-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .alert-content strong {
    font-size: var(--font-size-sm);
    font-weight: var(--font-weight-semibold);
  }

  .alert-content span {
    font-size: var(--font-size-sm);
    color: var(--color-text-secondary);
  }

  .alert-success {
    background: var(--color-success-bg);
    border-color: var(--color-success-border);
  }

  .alert-success .alert-icon {
    color: var(--color-success);
  }

  .alert-warning {
    background: var(--color-warning-bg);
    border-color: var(--color-warning-border);
  }

  .alert-warning .alert-icon {
    color: #92400e;
  }

  .alert-error {
    background: var(--color-danger-bg);
    border-color: var(--color-danger-border);
  }

  .alert-error .alert-icon {
    color: var(--color-danger);
  }

  .alert-info {
    background: var(--color-info-bg);
    border-color: var(--color-info-border);
  }

  .alert-info .alert-icon {
    color: var(--color-info);
  }

  /* Spacing System */
  .spacing-showcase {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-6);
    background: var(--color-bg-off-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
  }

  .spacing-item {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }

  .spacing-bar {
    height: var(--space-4);
    background: var(--color-primary);
    border-radius: var(--radius-sm);
  }

  .spacing-item span {
    font-size: var(--font-size-sm);
    color: var(--color-text-secondary);
    min-width: 120px;
  }

  /* Border Radius System */
  .radius-showcase {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-6);
    padding: var(--space-6);
    background: var(--color-bg-off-white);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
  }

  .radius-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
  }

  .radius-box {
    width: 80px;
    height: 80px;
    background: var(--color-primary);
    border: 2px solid var(--color-border);
  }

  .radius-item span {
    font-size: var(--font-size-xs);
    color: var(--color-text-secondary);
  }
</style>
