<!--
  Claude Design System Demo
  Zoom Tracker App
  Authored by: Claude
  Created: 2026-03-28

  This file showcases the Claude Design System focusing on:
  - Large readable fonts (base 18px for important content)
  - Professional styling with 8px button/input radius
  - Strict token system (no ad-hoc colors)
  - Zero decorative animations
  - High readability and accessibility

  See ../docs/Claude-DESIGN_SYSTEM_GUIDE.md for the complete guide.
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
    { id: 'left-early', label: '早退', labelEn: 'Left Early', color: '#dc2626', bg: '#fee2e2', border: '#fca5a5' },
    { id: 'missing', label: '缺席', labelEn: 'Missing', color: '#374151', bg: '#f3f4f6', border: '#d1d5db' },
    { id: 'returned', label: '返回', labelEn: 'Returned', color: '#0284c7', bg: '#e0f2fe', border: '#7dd3fc' },
  ];

  const sampleTableData = [
    { id: 1, name: '张三', pinyin: 'Zhāng Sān', status: 'present', group: '美国 - 加州', active: true },
    { id: 2, name: '李四', pinyin: 'Lǐ Sì', status: 'late', group: '中国 - 北京', active: true },
    { id: 3, name: '王五', pinyin: 'Wáng Wǔ', status: 'left-early', group: '欧洲 - 伦敦', active: false },
    { id: 4, name: '赵六', pinyin: 'Zhào Liù', status: 'missing', group: '美国 - 加州', active: true },
  ];
</script>

<main class="claude-design-system">
  <header class="demo-header">
    <div class="header-content">
      <div>
        <h1>{t('Claude 设计系统', 'Claude Design System')}</h1>
        <p class="subtitle">{t('专业、简洁、易读的视觉规范 —— 零花哨动画', 'Professional, clean, and highly readable visual standards — zero decorative animations')}</p>
      </div>
      <div class="header-meta">
        <span class="version-badge">Claude v1.0</span>
      </div>
    </div>
  </header>

  <!-- Design Philosophy -->
  <section class="demo-section">
    <h2>{t('设计哲学', 'Design Philosophy')}</h2>
    <div class="philosophy-grid">
      <div class="philosophy-card">
        <div class="philosophy-number">1</div>
        <h3>{t('可读性第一', 'Readability First')}</h3>
        <p>{t('大字体（18px 重点内容），高对比度，专为操作员优化', 'Large fonts (18px for important content), high contrast, optimized for operators')}</p>
      </div>
      <div class="philosophy-card">
        <div class="philosophy-number">2</div>
        <h3>{t('严格令牌化', 'Strict Tokenization')}</h3>
        <p>{t('所有颜色、间距、圆角都来自设计令牌，零硬编码', 'All colors, spacing, radius from tokens. Zero hardcoded values.')}</p>
      </div>
      <div class="philosophy-card">
        <div class="philosophy-number">3</div>
        <h3>{t('专业简洁', 'Professional Simplicity')}</h3>
        <p>{t('无渐变、无花哨动画、无多余装饰。只需功能性的过渡', 'No gradients, no decorative animations. Only functional transitions (0.1s).')}</p>
      </div>
      <div class="philosophy-card">
        <div class="philosophy-number">4</div>
        <h3>{t('结构化设计', 'Structured Design')}</h3>
        <p>{t('8px 圆角按钮给出更加专业、坚实的外观', '8px button radius for a more professional, structured appearance vs softer 6px')}</p>
      </div>
    </div>
  </section>

  <!-- Typography Scale -->
  <section class="demo-section">
    <h2>{t('字体系统', 'Typography System')}</h2>
    <div class="typography-showcase">
      <p class="type-note">{t('Claude 设计系统使用 18px 作为重点内容的基础，大于行业标准的 16px', 'Claude Design System uses 18px as the base for important content, larger than the standard 16px')}</p>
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
          <p class="body-large">{t('重要内容、表单标签、重点段落 - 18px 字体', 'Important content, form labels, key paragraphs - 18px font')}</p>
          <span class="type-spec">1.125rem / 18px / 400</span>
        </div>
        <div class="type-item">
          <span class="type-label">Body</span>
          <p class="body">{t('标准正文字体，用于大部分内容。清晰易读', 'Standard body text for most content. Clear and readable.')}</p>
          <span class="type-spec">1rem / 16px / 400</span>
        </div>
        <div class="type-item">
          <span class="type-label">Body Small</span>
          <p class="body-small">{t('次要信息、表格数据、说明文字', 'Secondary info, table data, captions')}</p>
          <span class="type-spec">0.875rem / 14px / 400</span>
        </div>
        <div class="type-item">
          <span class="type-label">Caption</span>
          <p class="caption">{t('标签、提示、最小化文本（永不低于 12px）', 'Labels, hints, minimal text (never below 12px)')}</p>
          <span class="type-spec">0.75rem / 12px / 500</span>
        </div>
      </div>
    </div>
  </section>

  <!-- Color System -->
  <section class="demo-section">
    <h2>{t('颜色令牌系统', 'Color Token System')}</h2>
    <p class="section-note">{t('所有颜色通过 CSS 变量管理，确保一致性。无硬编码的十六进制值', 'All colors managed via CSS variables for consistency. No hardcoded hex values.')}</p>
    
    <div class="color-section">
      <h3>{t('品牌色', 'Brand Colors')}</h3>
      <div class="color-grid">
        <div class="color-card">
          <div class="color-preview" style="background: #0b5cab;"></div>
          <div class="color-info">
            <div class="color-name">{t('主色', 'Primary')}</div>
            <code>#0b5cab</code>
            <span class="color-usage">{t('按钮、链接、激活状态', 'Buttons, links, active states')}</span>
          </div>
        </div>
        <div class="color-card">
          <div class="color-preview" style="background: #0a4a8a;"></div>
          <div class="color-info">
            <div class="color-name">{t('主色悬停', 'Primary Hover')}</div>
            <code>#0a4a8a</code>
            <span class="color-usage">{t('悬停和活跃状态', 'Hover and active states')}</span>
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
            <span class="color-usage">{t('在场、完成、验证', 'Present, completed, verified')}</span>
          </div>
        </div>
        <div class="color-card warning">
          <div class="color-preview" style="background: #f59e0b;"></div>
          <div class="color-info">
            <div class="color-name">{t('警告', 'Warning')}</div>
            <code>#f59e0b</code>
            <span class="color-usage">{t('迟到、待审核、注意', 'Late, pending, caution')}</span>
          </div>
        </div>
        <div class="color-card danger">
          <div class="color-preview" style="background: #dc2626;"></div>
          <div class="color-info">
            <div class="color-name">{t('危险', 'Danger')}</div>
            <code>#dc2626</code>
            <span class="color-usage">{t('早退、删除、错误', 'Left early, delete, error')}</span>
          </div>
        </div>
        <div class="color-card info">
          <div class="color-preview" style="background: #0284c7;"></div>
          <div class="color-info">
            <div class="color-name">{t('信息', 'Info')}</div>
            <code>#0284c7</code>
            <span class="color-usage">{t('返回、提示、信息', 'Returned, tips, info')}</span>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Button System -->
  <section class="demo-section">
    <h2>{t('按钮系统', 'Button System')}</h2>
    <p class="section-note">{t('所有按钮统一使用 8px 圆角，给出结构化、专业的外观', 'All buttons use 8px radius uniformly for a structured, professional look')}</p>
    
    <div class="button-showcase">
      <div class="button-category">
        <h3>{t('主要按钮', 'Primary Buttons')}</h3>
        <p class="button-usage">{t('用于主要操作：保存、提交、发送、新建', 'For primary actions: save, submit, send, create')}}</p>
        <div class="button-row">
          <button class="btn btn-primary">
            {t('保存', 'Save')}
          </button>
          <button class="btn btn-primary">
            <span class="btn-icon">➕</span>
            {t('新建', 'Create')}
          </button>
          <button class="btn btn-primary" disabled>
            {t('禁用状态', 'Disabled')}
          </button>
        </div>
        <div class="code-example">
          <code>&lt;button class="btn btn-primary"&gt;</code>
        </div>
      </div>

      <div class="button-category">
        <h3>{t('次要按钮', 'Secondary Buttons')}</h3>
        <p class="button-usage">{t('用于次要操作：取消、关闭、返回', 'For secondary actions: cancel, close, back')}}</p>
        <div class="button-row">
          <button class="btn btn-secondary">
            {t('取消', 'Cancel')}
          </button>
          <button class="btn btn-secondary">
            {t('关闭', 'Close')}
          </button>
          <button class="btn btn-secondary" disabled>
            {t('禁用状态', 'Disabled')}
          </button>
        </div>
        <div class="code-example">
          <code>&lt;button class="btn btn-secondary"&gt;</code>
        </div>
      </div>

      <div class="button-category">
        <h3>{t('危险按钮', 'Danger Buttons')}</h3>
        <p class="button-usage">{t('用于破坏性操作：删除、移除、清除', 'For destructive actions: delete, remove, clear')}}</p>
        <div class="button-row">
          <button class="btn btn-danger">
            <span class="btn-icon">🗑️</span>
            {t('删除', 'Delete')}
          </button>
          <button class="btn btn-danger">
            {t('移除', 'Remove')}
          </button>
          <button class="btn btn-danger" disabled>
            {t('禁用状态', 'Disabled')}
          </button>
        </div>
        <div class="code-example">
          <code>&lt;button class="btn btn-danger"&gt;</code>
        </div>
      </div>

      <div class="button-category">
        <h3>{t('幽灵按钮', 'Ghost Buttons')}</h3>
        <p class="button-usage">{t('用于低优先级操作：编辑、详情、预览', 'For low-priority: edit, details, preview')}}</p>
        <div class="button-row">
          <button class="btn btn-ghost">
            {t('编辑', 'Edit')}
          </button>
          <button class="btn btn-ghost">
            {t('详情', 'Details')}
          </button>
          <button class="btn btn-ghost" disabled>
            {t('禁用', 'Disabled')}
          </button>
        </div>
        <div class="code-example">
          <code>&lt;button class="btn btn-ghost"&gt;</code>
        </div>
      </div>

      <div class="button-category">
        <h3>{t('按钮尺寸', 'Button Sizes')}</h3>
        <p class="button-usage">{t('三种标准尺寸，适应不同布局需求', 'Three standard sizes for different layout needs')}}</p>
        <div class="button-row sizes">
          <button class="btn btn-primary btn-small">{t('小', 'Small')}</button>
          <button class="btn btn-primary">{t('标准', 'Standard')}</button>
          <button class="btn btn-primary btn-large">{t('大', 'Large')}</button>
        </div>
        <div class="code-example">
          <code>btn-small | standard | btn-large</code>
        </div>
      </div>
    </div>
  </section>

  <!-- Form Elements -->
  <section class="demo-section">
    <h2>{t('表单元素', 'Form Elements')}</h2>
    <p class="section-note">{t('所有输入框使用 8px 圆角，16px 字体，0.75rem 内边距，确保易读易操作', 'All inputs use 8px radius, 16px font, consistent padding for readability')}}</p>
    
    <div class="form-showcase">
      <div class="form-grid">
        <div class="form-group">
          <label class="form-label">{t('文本输入', 'Text Input')}</label>
          <input type="text" class="form-input" placeholder={t('输入示例文本', 'Example text')} />
          <span class="form-help">{t('帮助文本：这是一个标准输入框', 'Help text: This is a standard input')}}</span>
        </div>

        <div class="form-group">
          <label class="form-label">{t('邮箱输入', 'Email Input')}</label>
          <input type="email" class="form-input" placeholder="user@example.com" />
        </div>

        <div class="form-group">
          <label class="form-label">{t('搜索输入', 'Search Input')}</label>
          <input type="text" class="form-input" placeholder={t('搜索...', 'Search...')} />
        </div>

        <div class="form-group">
          <label class="form-label">{t('选择框', 'Select Dropdown')}</label>
          <select class="form-select">
            <option value="">{t('请选择一个选项', 'Select an option')}</option>
            <option value="option1">{t('选项 1', 'Option 1')}</option>
            <option value="option2">{t('选项 2', 'Option 2')}</option>
            <option value="option3">{t('选项 3', 'Option 3')}</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">{t('文本区域', 'Textarea')}</label>
          <textarea class="form-textarea" rows="3" placeholder={t('请输入多行文本', 'Multi-line text')}></textarea>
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
              <span>{t('选项 C （已选）', 'Option C (selected)')}</span>
            </label>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">{t('单选框', 'Radio Buttons')}</label>
          <div class="radio-group">
            <label class="radio-label">
              <input type="radio" name="radio-demo" class="form-radio" />
              <span>{t('选项 1', 'Option 1')}</span>
            </label>
            <label class="radio-label">
              <input type="radio" name="radio-demo" class="form-radio" checked />
              <span>{t('选项 2 （已选）', 'Option 2 (selected)')}</span>
            </label>
            <label class="radio-label">
              <input type="radio" name="radio-demo" class="form-radio" />
              <span>{t('选项 3', 'Option 3')}</span>
            </label>
          </div>
        </div>
      </div>

      <div class="form-states">
        <h3>{t('输入框状态', 'Input States')}</h3>
        <div class="state-examples">
          <div class="form-group">
            <label class="form-label">{t('默认状态', 'Default State')}</label>
            <input type="text" class="form-input" value={t('默认状态', 'Default state')} />
          </div>
          <div class="form-group">
            <label class="form-label">{t('聚焦状态', 'Focused State')}</label>
            <input type="text" class="form-input focused" value={t('聚焦时显示', 'Focused state')} />
          </div>
          <div class="form-group">
            <label class="form-label">{t('错误状态', 'Error State')}</label>
            <input type="text" class="form-input error" value={t('这是错误状态', 'Error state')} />
            <span class="field-error">{t('❌ 请输入有效值', '❌ Please enter a valid value')}}</span>
          </div>
          <div class="form-group">
            <label class="form-label">{t('禁用状态', 'Disabled State')}</label>
            <input type="text" class="form-input" disabled value={t('禁用状态', 'Disabled state')} />
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Cards -->
  <section class="demo-section">
    <h2>{t('卡片与面板', 'Cards & Panels')}</h2>
    <p class="section-note">{t('卡片使用 12px 圆角，轻微边框，无过度阴影。保持简洁专业', 'Cards use 12px radius, subtle border, no excessive shadows')}}</p>
    
    <div class="cards-showcase">
      <div class="card-grid">
        <div class="card">
          <div class="card-header">
            <h3>{t('标准卡片', 'Standard Card')}</h3>
          </div>
          <div class="card-content">
            <p>{t('用于显示相关信息的标准卡片组件。支持标题、内容和操作区域。', 'Standard card for displaying related information. Supports header, content, and actions.')}</p>
          </div>
          <div class="card-actions">
            <button class="btn btn-secondary btn-small">{t('取消', 'Cancel')}</button>
            <button class="btn btn-primary btn-small">{t('确认', 'Confirm')}</button>
          </div>
        </div>

        <div class="card card-warning">
          <div class="card-header">
            <h3>⚠️ {t('警告卡片', 'Warning Card')}</h3>
          </div>
          <div class="card-content">
            <p>{t('用于显示重要提醒或警告信息。黄色边框突出显示状态。', 'For important reminders or warnings. Yellow border highlights state.')}</p>
          </div>
          <div class="card-actions">
            <button class="btn btn-secondary btn-small">{t('稍后', 'Later')}</button>
            <button class="btn btn-primary btn-small">{t('知道了', 'Got it')}</button>
          </div>
        </div>

        <div class="card card-danger">
          <div class="card-header">
            <h3>❌ {t('错误卡片', 'Error Card')}</h3>
          </div>
          <div class="card-content">
            <p>{t('用于显示错误或失败信息。红色边框表示需要立即关注。', 'For errors or failures. Red border indicates immediate attention.')}</p>
          </div>
          <div class="card-actions">
            <button class="btn btn-secondary btn-small">{t('关闭', 'Close')}</button>
            <button class="btn btn-danger btn-small">{t('重试', 'Retry')}</button>
          </div>
        </div>

        <div class="card card-success">
          <div class="card-header">
            <h3>✓ {t('成功卡片', 'Success Card')}</h3>
          </div>
          <div class="card-content">
            <p>{t('用于显示成功或完成状态。绿色边框传达积极反馈。', 'For success or completion. Green border conveys positive feedback.')}</p>
          </div>
          <div class="card-actions">
            <button class="btn btn-primary btn-small">{t('继续', 'Continue')}</button>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Status Chips -->
  <section class="demo-section">
    <h2>{t('状态芯片', 'Status Chips')}</h2>
    <p class="section-note">{t('语义颜色芯片用于指示出席状态。一致的圆角（6px）和内边距', 'Semantic color chips for attendance status. Consistent radius and padding')}}</p>
    
    <div class="chips-showcase">
      <h3>{t('出席状态', 'Attendance Status')}</h3>
      <div class="chip-row">
        {#each sampleStatuses as status}
          <span class="status-chip" style="background-color: {status.bg}; color: {status.color}; border: 1px solid {status.border};">
            {t(status.label, status.labelEn)}
          </span>
        {/each}
      </div>
    </div>
  </section>

  <!-- Table -->
  <section class="demo-section">
    <h2>{t('数据表格', 'Data Tables')}</h2>
    <p class="section-note">{t('表格使用 16px 字体，清晰的行分隔，易于扫描的布局', 'Tables use 16px font, clear row separation, scannable layout')}}</p>
    
    <div class="table-showcase">
      <div class="table-title">
        <h3>{t('参会人员列表', 'Participant List')}</h3>
        <span class="count-badge">{sampleTableData.length}</span>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width: 3rem;">{t('ID', 'ID')}</th>
              <th>{t('姓名', 'Name')}</th>
              <th>{t('拼音', 'Pinyin')}</th>
              <th>{t('状态', 'Status')}</th>
              <th>{t('分组', 'Group')}</th>
              <th style="width: 4rem;">{t('启用', 'Active')}</th>
            </tr>
          </thead>
          <tbody>
            {#each sampleTableData as row (row.id)}
            {@const status = sampleStatuses.find(s => s.id === row.status)}
              <tr class="data-row">
                <td class="text-mono">{row.id}</td>
                <td><strong>{row.name}</strong></td>
                <td class="text-secondary">{row.pinyin}</td>
                <td>
                  {#if status}
                    <span class="status-chip-compact" style="background-color: {status.bg}; color: {status.color}; border: 1px solid {status.border};">
                      {t(status.label, status.labelEn)}
                    </span>
                  {/if}
                </td>
                <td>{row.group}</td>
                <td class="text-center">{row.active ? '✓' : '✗'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </section>

  <!-- Spacing System -->
  <section class="demo-section">
    <h2>{t('间距系统', 'Spacing System')}</h2>
    <p class="section-note">{t('基于 4px 的网格系统，确保所有间距都是标准化的', 'Based on 4px grid system for standardized spacing')}}</p>
    <div class="spacing-showcase">
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 0.25rem;"></div>
        <span>--space-1: 0.25rem (4px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 0.5rem;"></div>
        <span>--space-2: 0.5rem (8px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 0.75rem;"></div>
        <span>--space-3: 0.75rem (12px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 1rem;"></div>
        <span>--space-4: 1rem (16px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 1.5rem;"></div>
        <span>--space-6: 1.5rem (24px)</span>
      </div>
      <div class="spacing-item">
        <div class="spacing-bar" style="width: 2rem;"></div>
        <span>--space-8: 2rem (32px)</span>
      </div>
    </div>
  </section>

  <!-- Border Radius -->
  <section class="demo-section">
    <h2>{t('圆角系统', 'Border Radius System')}</h2>
    <p class="section-note">{t('严格的圆角规范：按钮/输入 8px，卡片 12px，胶囊 9999px', 'Strict radius system: buttons/inputs 8px, cards 12px, pills 9999px')}}</p>
    <div class="radius-showcase">
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 4px;"></div>
        <span>--radius-sm: 4px</span>
      </div>
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 6px;"></div>
        <span>--radius-md: 6px</span>
      </div>
      <div class="radius-item radius-highlight">
        <div class="radius-box" style="border-radius: 8px;"></div>
        <span>--radius-lg: 8px ⭐ {t('按钮/输入', 'Buttons/Inputs')}</span>
      </div>
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 12px;"></div>
        <span>--radius-xl: 12px {t('（卡片）', '(Cards)')}</span>
      </div>
      <div class="radius-item">
        <div class="radius-box" style="border-radius: 9999px;"></div>
        <span>--radius-full: 9999px</span>
      </div>
    </div>
  </section>

  <!-- Implementation Rules -->
  <section class="demo-section implementation">
    <h2>{t('实现规则', 'Implementation Rules')}</h2>
    <div class="rules-grid">
      <div class="rules-card must-do">
        <h3>{t('✅ 必须做的事', 'MUST DO')}</h3>
        <ul>
          <li>{t('使用 CSS 变量（无硬编码十六进制值）', 'Use CSS variables (no hardcoded hex)')}</li>
          <li>{t('所有按钮使用 8px 圆角', 'All buttons use 8px radius')}</li>
          <li>{t('所有输入框使用 8px 圆角', 'All inputs use 8px radius')}</li>
          <li>{t('文本必须可读（深色字体在浅色背景）', 'Text must be readable (dark on light)')}</li>
          <li>{t('遵循字体令牌大小', 'Follow font size tokens')}</li>
          <li>{t('中文和英文文本等同对待', 'Treat Chinese & English equally')}</li>
        </ul>
      </div>
      <div class="rules-card must-not">
        <h3>{t('❌ 禁止的事', 'MUST NOT')}</h3>
        <ul>
          <li>{t('使用 margin 代替 padding', 'Use margin instead of padding')}</li>
          <li>{t('创建新颜色值（使用令牌）', 'Create new color values')}</li>
          <li>{t('添加装饰性动画或渐变', 'Add decorative animations')}</li>
          <li>{t('混合不同的圆角值', 'Mix different radius values')}</li>
          <li>{t('字体小于 12px', 'Font sizes below 12px')}</li>
          <li>{t('白字 on 白背景或深色 on 深色', 'White on white or dark on dark text')}</li>
        </ul>
      </div>
    </div>
  </section>

  <!-- Key Differences from Qwen -->
  <section class="demo-section comparison">
    <h2>{t('Claude vs Qwen 对比', 'Claude vs Qwen Comparison')}</h2>
    <div class="comparison-table">
      <table class="data-table">
        <thead>
          <tr>
            <th>{t('方面', 'Aspect')}</th>
            <th>Qwen</th>
            <th>Claude</th>
            <th>{t('区别', 'Difference')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>{t('按钮圆角', 'Button Radius')}</strong></td>
            <td>6px（柔和）</td>
            <td>8px（结构化）</td>
            <td>{t('Claude 更专业、坚实', 'Claude feels more structured')}</td>
          </tr>
          <tr>
            <td><strong>{t('重点字体', 'Large Font')}</strong></td>
            <td>18px（可选）</td>
            <td>18px（默认）</td>
            <td>{t('Claude 默认更大', 'Claude defaults to larger')}</td>
          </tr>
          <tr>
            <td><strong>{t('过渡时间', 'Transitions')}</strong></td>
            <td>0.15s</td>
            <td>0.1s（仅功能）</td>
            <td>{t('Claude 更快速反应', 'Claude responds quicker')}</td>
          </tr>
          <tr>
            <td><strong>{t('动画', 'Animations')}</strong></td>
            <td>最小化', 'Minimal')}</td>
            <td>{t('零装饰', 'Zero decorative')}</td>
            <td>{t('Claude 绝无花哨动画', 'Claude has zero fancy')}</td>
          </tr>
          <tr>
            <td><strong>{t('焦点', 'Philosophy')}</strong></td>
            <td>{t('平衡美观和功能', 'Beauty + function')}</td>
            <td>{t('专业简洁至上', 'Professional first')}</td>
            <td>{t('Claude 更严肃、更实用', 'Claude is more serious')}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</main>

<style>
  /* ============================================
     CLAUDE DESIGN SYSTEM
     Zoom Tracker App - Professional & Clean
     ============================================ */

  :global(.claude-design-system) {
    /* Colors - Brand */
    --color-primary: #0b5cab;
    --color-primary-hover: #0a4a8a;
    --color-primary-light: #e8f1ff;
    
    /* Colors - Semantic */
    --color-success: #059669;
    --color-success-bg: #dcfce7;
    --color-warning: #f59e0b;
    --color-warning-bg: #fef3c7;
    --color-danger: #dc2626;
    --color-danger-bg: #fee2e2;
    --color-info: #0284c7;
    --color-info-bg: #e0f2fe;
    
    /* Colors - Neutral */
    --color-text-primary: #1f2937;
    --color-text-secondary: #374151;
    --color-text-muted: #6b7280;
    --color-border: #e5e7eb;
    --color-bg-light: #f3f4f6;
    --color-bg-white: #ffffff;
  }

  .claude-design-system {
    max-width: 1400px;
    margin: 0 auto;
    padding: 2rem;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans SC', sans-serif;
    color: var(--color-text-primary);
    background: white;
  }

  /* Header */
  .demo-header {
    margin-bottom: 3rem;
    padding-bottom: 2rem;
    border-bottom: 2px solid var(--color-border);
  }

  .header-content {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 2rem;
  }

  .demo-header h1 {
    font-size: 2.5rem;
    font-weight: 600;
    margin: 0 0 0.5rem 0;
    line-height: 1.2;
  }

  .subtitle {
    font-size: 1.125rem;
    color: var(--color-text-secondary);
    margin: 0;
  }

  .version-badge {
    display: inline-block;
    padding: 0.25rem 0.75rem;
    background: var(--color-primary-light);
    color: var(--color-primary);
    font-size: 0.875rem;
    font-weight: 600;
    border-radius: 9999px;
  }

  /* Sections */
  .demo-section {
    margin-bottom: 3rem;
  }

  .demo-section h2 {
    font-size: 1.75rem;
    font-weight: 600;
    margin: 0 0 1.5rem 0;
    padding-bottom: 0.75rem;
    border-bottom: 2px solid var(--color-border);
  }

  .demo-section h3 {
    font-size: 1.125rem;
    font-weight: 600;
    margin: 0 0 1rem 0;
    color: var(--color-text-secondary);
  }

  .section-note,
  .type-note {
    font-size: 0.875rem;
    color: var(--color-text-muted);
    margin-bottom: 1.5rem;
    padding: 0.75rem 1rem;
    background: var(--color-bg-light);
    border-radius: 8px;
    border-left: 3px solid var(--color-primary);
  }

  /* Philosophy Grid */
  .philosophy-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 1.5rem;
  }

  .philosophy-card {
    padding: 1.5rem;
    background: var(--color-bg-light);
    border: 1px solid var(--color-border);
    border-radius: 12px;
    position: relative;
  }

  .philosophy-number {
    position: absolute;
    top: 1rem;
    right: 1rem;
    font-size: 2rem;
    font-weight: 600;
    color: var(--color-primary);
    opacity: 0.3;
  }

  .philosophy-card h3 {
    margin: 0 0 0.5rem 0;
    font-size: 1rem;
  }

  .philosophy-card p {
    margin: 0;
    font-size: 0.875rem;
    line-height: 1.5;
  }

  /* Typography */
  .type-scale {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .type-item {
    padding: 1rem;
    background: var(--color-bg-light);
    border-radius: 8px;
    border: 1px solid var(--color-border);
  }

  .type-label {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--color-text-muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .type-item h1 {
    margin: 0.5rem 0 0 0;
    font-size: 2.5rem;
    font-weight: 600;
  }

  .type-item h2 {
    margin: 0.5rem 0 0 0;
    font-size: 1.75rem;
    font-weight: 600;
  }

  .type-item h3 {
    margin: 0.5rem 0 0 0;
    font-size: 1.25rem;
    font-weight: 600;
  }

  .body-large {
    margin: 0.5rem 0 0 0;
    font-size: 1.125rem;
  }

  .body {
    margin: 0.5rem 0 0 0;
    font-size: 1rem;
  }

  .body-small {
    margin: 0.5rem 0 0 0;
    font-size: 0.875rem;
  }

  .caption {
    margin: 0.5rem 0 0 0;
    font-size: 0.75rem;
    font-weight: 500;
  }

  .type-spec {
    display: block;
    margin-top: 0.5rem;
    font-size: 0.75rem;
    color: var(--color-text-muted);
    font-family: monospace;
  }

  /* Color System */
  .color-section {
    margin-bottom: 2rem;
  }

  .color-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1rem;
    margin-bottom: 1.5rem;
  }

  .color-card {
    display: flex;
    border: 1px solid var(--color-border);
    border-radius: 8px;
    overflow: hidden;
    background: white;
  }

  .color-preview {
    width: 80px;
    min-height: 80px;
    flex-shrink: 0;
  }

  .color-info {
    padding: 0.75rem;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .color-name {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--color-text-primary);
  }

  .color-info code {
    font-size: 0.75rem;
    color: var(--color-text-muted);
    font-family: monospace;
  }

  .color-usage {
    font-size: 0.75rem;
    color: var(--color-text-secondary);
  }

  /* Buttons */
  .button-showcase {
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }

  .button-category {
    padding: 1.5rem;
    background: var(--color-bg-light);
    border-radius: 8px;
    border: 1px solid var(--color-border);
  }

  .button-usage {
    font-size: 0.875rem;
    color: var(--color-text-muted);
    margin-bottom: 1rem;
  }

  .button-row {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }

  .button-row.sizes {
    gap: 1.5rem;
  }

  .code-example {
    font-size: 0.75rem;
    color: var(--color-text-muted);
    margin-top: 0.75rem;
    padding: 0.5rem 0.75rem;
    background: white;
    border-radius: 4px;
    font-family: monospace;
  }

  /* Button Variants */
  .btn {
    padding: 0.5rem 1rem;
    border-radius: 8px;
    border: none;
    font-size: 1rem;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.1s ease, border-color 0.1s ease;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    white-space: nowrap;
  }

  .btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .btn-primary {
    background: var(--color-primary);
    color: white;
  }

  .btn-primary:hover:not(:disabled) {
    background: var(--color-primary-hover);
  }

  .btn-secondary {
    background: var(--color-bg-light);
    color: var(--color-text-primary);
    border: 1px solid var(--color-border);
  }

  .btn-secondary:hover:not(:disabled) {
    background: #e5e7eb;
  }

  .btn-danger {
    background: var(--color-danger);
    color: white;
  }

  .btn-danger:hover:not(:disabled) {
    background: #b91c1c;
  }

  .btn-ghost {
    background: transparent;
    color: var(--color-primary);
    border: 1px solid var(--color-border);
  }

  .btn-ghost:hover:not(:disabled) {
    background: var(--color-primary-light);
  }

  .btn-small {
    padding: 0.375rem 0.75rem;
    font-size: 0.875rem;
  }

  .btn-large {
    padding: 0.625rem 1.25rem;
    font-size: 1.125rem;
  }

  .btn-icon {
    font-size: 1.125rem;
  }

  /* Forms */
  .form-showcase {
    display: flex;
    flex-direction: column;
    gap: 2rem;
  }

  .form-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .form-label {
    font-size: 1rem;
    font-weight: 500;
    color: var(--color-text-primary);
  }

  .form-input,
  .form-select,
  .form-textarea {
    padding: 0.75rem;
    border: 1px solid var(--color-border);
    border-radius: 8px;
    font-size: 1rem;
    font-family: inherit;
    color: var(--color-text-primary);
    background: white;
    transition: border-color 0.1s ease, box-shadow 0.1s ease;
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
    box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
  }

  .form-input:disabled,
  .form-select:disabled,
  .form-textarea:disabled {
    background: var(--color-bg-light);
    color: var(--color-text-muted);
    cursor: not-allowed;
  }

  .form-help {
    font-size: 0.875rem;
    color: var(--color-text-muted);
  }

  .field-error {
    font-size: 0.875rem;
    color: var(--color-danger);
  }

  .checkbox-group,
  .radio-group {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .checkbox-label,
  .radio-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
    font-size: 1rem;
  }

  .form-checkbox,
  .form-radio {
    width: 20px;
    height: 20px;
    cursor: pointer;
  }

  .form-states {
    padding: 1.5rem;
    background: var(--color-bg-light);
    border-radius: 8px;
  }

  .state-examples {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
  }

  /* Cards */
  .cards-showcase {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1.5rem;
  }

  .card {
    padding: 1.5rem;
    background: white;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .card-header {
    border-bottom: 1px solid var(--color-border);
    padding-bottom: 1rem;
  }

  .card-header h3 {
    margin: 0;
    font-size: 1.125rem;
    color: var(--color-text-primary);
  }

  .card-content {
    flex: 1;
  }

  .card-content p {
    margin: 0;
    font-size: 1rem;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .card-actions {
    display: flex;
    gap: 0.75rem;
    justify-content: flex-end;
    padding-top: 1rem;
    border-top: 1px solid var(--color-border);
  }

  .card-warning {
    border-color: var(--color-warning-bg);
    background: #fffbf0;
  }

  .card-danger {
    border-color: var(--color-danger-bg);
    background: #fef8f8;
  }

  .card-success {
    border-color: var(--color-success-bg);
    background: #f0fdf4;
  }

  /* Chips */
  .chips-showcase {
    padding: 1.5rem;
    background: var(--color-bg-light);
    border-radius: 8px;
  }

  .chip-row {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .status-chip {
    display: inline-block;
    padding: 0.5rem 1rem;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 500;
  }

  .status-chip-compact {
    display: inline-block;
    padding: 0.375rem 0.75rem;
    border-radius: 6px;
    font-size: 0.75rem;
    font-weight: 500;
  }

  /* Table */
  .table-showcase {
    padding: 1.5rem;
    background: var(--color-bg-light);
    border-radius: 8px;
  }

  .table-title {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.5rem;
  }

  .count-badge {
    display: inline-block;
    padding: 0.25rem 0.75rem;
    background: var(--color-primary);
    color: white;
    border-radius: 9999px;
    font-size: 0.875rem;
    font-weight: 600;
  }

  .table-wrapper {
    overflow-x: auto;
    border-radius: 8px;
    border: 1px solid var(--color-border);
    background: white;
  }

  .data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 1rem;
  }

  .data-table thead {
    background: var(--color-bg-light);
    border-bottom: 2px solid var(--color-border);
  }

  .data-table th {
    padding: 1rem;
    text-align: left;
    font-weight: 600;
    color: var(--color-text-primary);
  }

  .data-table td {
    padding: 0.875rem 1rem;
    border-bottom: 1px solid var(--color-border);
  }

  .data-row:hover {
    background: var(--color-bg-light);
  }

  .text-mono {
    font-family: monospace;
    font-size: 0.875rem;
  }

  .text-secondary {
    color: var(--color-text-muted);
  }

  .text-center {
    text-align: center;
  }

  /* Spacing */
  .spacing-showcase {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    padding: 1.5rem;
    background: var(--color-bg-light);
    border-radius: 8px;
  }

  .spacing-item {
    display: flex;
    align-items: center;
    gap: 1rem;
  }

  .spacing-bar {
    height: 24px;
    background: var(--color-primary);
    border-radius: 4px;
    display: flex;
    align-items: center;
  }

  .spacing-item span {
    font-size: 0.875rem;
    color: var(--color-text-secondary);
    font-family: monospace;
    white-space: nowrap;
  }

  /* Radius */
  .radius-showcase {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 1.5rem;
    padding: 1.5rem;
    background: var(--color-bg-light);
    border-radius: 8px;
  }

  .radius-item {
    text-align: center;
  }

  .radius-item.radius-highlight span {
    color: var(--color-primary);
    font-weight: 600;
  }

  .radius-box {
    width: 80px;
    height: 80px;
    margin: 0 auto 0.75rem;
    background: var(--color-primary);
    border: 2px solid var(--color-border);
  }

  .radius-item span {
    display: block;
    font-size: 0.875rem;
    color: var(--color-text-secondary);
  }

  /* Implementation Rules */
  .implementation {
    padding: 2rem;
    background: #f9fafb;
    border-radius: 8px;
    border: 1px solid var(--color-border);
  }

  .rules-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 2rem;
  }

  .rules-card {
    padding: 1.5rem;
    border-radius: 8px;
    border: 2px solid;
  }

  .rules-card h3 {
    margin: 0 0 1rem 0;
    font-size: 1.125rem;
  }

  .must-do {
    border-color: var(--color-success-bg);
    background: #f0fdf4;
  }

  .must-not {
    border-color: var(--color-danger-bg);
    background: #fef8f8;
  }

  .rules-card ul {
    margin: 0;
    padding-left: 1.5rem;
    list-style: none;
  }

  .rules-card li {
    margin-bottom: 0.75rem;
    font-size: 0.875rem;
    color: var(--color-text-secondary);
    line-height: 1.5;
  }

  .rules-card li:before {
    content: '✓ ';
    font-weight: 600;
    color: var(--color-success);
    margin-right: 0.5rem;
  }

  .must-not li:before {
    content: '✗ ';
    color: var(--color-danger);
  }

  /* Comparison */
  .comparison-table {
    padding: 1.5rem;
    background: var(--color-bg-light);
    border-radius: 8px;
    overflow-x: auto;
  }

  .comparison-table .data-table {
    font-size: 0.875rem;
  }

  .comparison-table th,
  .comparison-table td {
    padding: 0.75rem;
  }
</style>
