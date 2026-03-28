<script lang="ts">
  import { pickText, uiLanguage } from '../../lib/i18n';

  function t(zh: string, en: string) {
    return pickText($uiLanguage, zh, en);
  }

  // Sample data for demonstration
  const sampleStatuses = [
    { id: 'present', label: '在场', labelEn: 'Present', color: '#059669' },
    { id: 'late', label: '迟到', labelEn: 'Late', color: '#f59e0b' },
    { id: 'left-early', label: '早退', labelEn: 'Left Early', color: '#dc2626' },
    { id: 'missing', label: '缺席', labelEn: 'Missing', color: '#6b7280' },
  ];

  const sampleGroups = [
    { id: 'group-a', label: '美国 - 加州', count: 15 },
    { id: 'group-b', label: '中国 - 北京', count: 8 },
    { id: 'group-c', label: '欧洲 - 伦敦', count: 5 },
  ];

  const sampleTableData = [
    { id: 1, name: '张三', status: 'present', group: '美国 - 加州', active: true },
    { id: 2, name: '李四', status: 'late', group: '中国 - 北京', active: false },
    { id: 3, name: '王五', status: 'left-early', group: '欧洲 - 伦敦', active: true },
    { id: 4, name: '赵六', status: 'missing', group: '美国 - 加州', active: true },
  ];
</script>

<main class="design-system-demo">
  <header class="demo-header">
    <h1>{t('设计系统演示', 'Design System Demo')}</h1>
    <p>{t('展示应用中所有 UI 组件的一致性样式', 'Showcasing consistent styling for all UI components in the app')}</p>
  </header>

  <!-- Color Palette -->
  <section class="demo-section">
    <h2>{t('颜色系统', 'Color System')}</h2>
    <div class="color-grid">
      <div class="color-item">
        <div class="color-swatch primary"></div>
        <span>Primary (#0b5cab)</span>
      </div>
      <div class="color-item">
        <div class="color-swatch success"></div>
        <span>Success (#059669)</span>
      </div>
      <div class="color-item">
        <div class="color-swatch warning"></div>
        <span>Warning (#f59e0b)</span>
      </div>
      <div class="color-item">
        <div class="color-swatch danger"></div>
        <span>Danger (#dc2626)</span>
      </div>
      <div class="color-item">
        <div class="color-swatch neutral"></div>
        <span>Neutral (#6b7280)</span>
      </div>
      <div class="color-item">
        <div class="color-swatch background"></div>
        <span>Background (#ffffff)</span>
      </div>
    </div>
  </section>

  <!-- Typography -->
  <section class="demo-section">
    <h2>{t('字体系统', 'Typography System')}</h2>
    <div class="typography-examples">
      <div class="typo-item">
        <h1>H1 - 页面标题 (3.2em, 600)</h1>
      </div>
      <div class="typo-item">
        <h2>H2 - 章节标题 (2em, 600)</h2>
      </div>
      <div class="typo-item">
        <h3>H3 - 小节标题 (1.5em, 600)</h3>
      </div>
      <div class="typo-item">
        <p class="body-large">正文大字体 (1.125rem, 400) - 用于重要内容</p>
      </div>
      <div class="typo-item">
        <p class="body">正文字体 (1rem, 400) - 标准正文</p>
      </div>
      <div class="typo-item">
        <p class="body-small">正文小字体 (0.875rem, 400) - 次要信息</p>
      </div>
      <div class="typo-item">
        <p class="caption">说明文字 (0.75rem, 400) - 提示和标签</p>
      </div>
    </div>
  </section>

  <!-- Buttons -->
  <section class="demo-section">
    <h2>{t('按钮系统', 'Button System')}</h2>
    <div class="button-grid">
      <div class="button-group">
        <h3>{t('主要按钮', 'Primary Buttons')}</h3>
        <button class="btn btn-primary">{t('主要操作', 'Primary Action')}</button>
        <button class="btn btn-primary" disabled>{t('禁用状态', 'Disabled')}</button>
      </div>

      <div class="button-group">
        <h3>{t('次要按钮', 'Secondary Buttons')}</h3>
        <button class="btn btn-secondary">{t('次要操作', 'Secondary Action')}</button>
        <button class="btn btn-secondary" disabled>{t('禁用状态', 'Disabled')}</button>
      </div>

      <div class="button-group">
        <h3>{t('危险按钮', 'Danger Buttons')}</h3>
        <button class="btn btn-danger">{t('删除操作', 'Delete Action')}</button>
        <button class="btn btn-danger" disabled>{t('禁用状态', 'Disabled')}</button>
      </div>

      <div class="button-group">
        <h3>{t('警告按钮', 'Warning Buttons')}</h3>
        <button class="btn btn-warning">{t('警告操作', 'Warning Action')}</button>
        <button class="btn btn-warning" disabled>{t('禁用状态', 'Disabled')}</button>
      </div>

      <div class="button-group">
        <h3>{t('幽灵按钮', 'Ghost Buttons')}</h3>
        <button class="btn btn-ghost">{t('幽灵操作', 'Ghost Action')}</button>
        <button class="btn btn-ghost" disabled>{t('禁用状态', 'Disabled')}</button>
      </div>

      <div class="button-group">
        <h3>{t('图标按钮', 'Icon Buttons')}</h3>
        <button class="btn btn-icon" title="添加">➕</button>
        <button class="btn btn-icon" title="编辑">✏️</button>
        <button class="btn btn-icon" title="删除">🗑️</button>
      </div>
    </div>
  </section>

  <!-- Form Elements -->
  <section class="demo-section">
    <h2>{t('表单元素', 'Form Elements')}</h2>
    <div class="form-examples">
      <div class="form-group">
        <label for="text-input">{t('文本输入', 'Text Input')}</label>
        <input id="text-input" type="text" class="form-input" placeholder={t('请输入文本', 'Enter text')} />
      </div>

      <div class="form-group">
        <label for="email-input">{t('邮箱输入', 'Email Input')}</label>
        <input id="email-input" type="email" class="form-input" placeholder="user@example.com" />
      </div>

      <div class="form-group">
        <label for="select-input">{t('选择框', 'Select')}</label>
        <select id="select-input" class="form-select">
          <option value="">{t('请选择', 'Select an option')}</option>
          <option value="option1">{t('选项 1', 'Option 1')}</option>
          <option value="option2">{t('选项 2', 'Option 2')}</option>
          <option value="option3">{t('选项 3', 'Option 3')}</option>
        </select>
      </div>

      <div class="form-group">
        <fieldset>
          <legend>{t('复选框', 'Checkboxes')}</legend>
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
        </fieldset>
      </div>

      <div class="form-group">
        <fieldset>
          <legend>{t('单选框', 'Radio Buttons')}</legend>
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
        </fieldset>
      </div>

      <div class="form-group">
        <label for="textarea-input">{t('文本区域', 'Textarea')}</label>
        <textarea id="textarea-input" class="form-textarea" rows="3" placeholder={t('请输入多行文本', 'Enter multi-line text')}></textarea>
      </div>
    </div>
  </section>

  <!-- Status Chips -->
  <section class="demo-section">
    <h2>{t('状态标签', 'Status Chips')}</h2>
    <div class="chip-examples">
      {#each sampleStatuses as status}
        <span class="status-chip" style="background-color: {status.color}20; color: {status.color}; border-color: {status.color}40;">
          {t(status.label, status.labelEn)}
        </span>
      {/each}
    </div>
  </section>

  <!-- Filter Chips -->
  <section class="demo-section">
    <h2>{t('筛选标签', 'Filter Chips')}</h2>
    <div class="chip-examples">
      {#each sampleGroups as group}
        <button class="filter-chip selected">
          {group.label} ({group.count})
        </button>
      {/each}
      <button class="filter-chip">
        {t('未分组', 'Ungrouped')} (3)
      </button>
    </div>
  </section>

  <!-- Tables -->
  <section class="demo-section">
    <h2>{t('数据表格', 'Data Tables')}</h2>
    <div class="table-container">
      <table class="data-table">
        <thead>
          <tr>
            <th>{t('ID', 'ID')}</th>
            <th>{t('姓名', 'Name')}</th>
            <th>{t('状态', 'Status')}</th>
            <th>{t('分组', 'Group')}</th>
            <th>{t('启用', 'Active')}</th>
            <th>{t('操作', 'Actions')}</th>
          </tr>
        </thead>
        <tbody>
          {#each sampleTableData as row}
          {@const status = sampleStatuses.find(s => s.id === row.status)}
            <tr>
              <td>{row.id}</td>
              <td>{row.name}</td>
              <td>
                {#if status}
                  <span class="status-chip inline" style="background-color: {status.color}20; color: {status.color}; border-color: {status.color}40;">
                    {t(status.label, status.labelEn)}
                  </span>
                {/if}
              </td>
              <td>{row.group}</td>
              <td>
                <input type="checkbox" class="boolean-checkbox" checked={row.active} disabled />
              </td>
              <td>
                <div class="action-buttons">
                  <button class="btn btn-ghost btn-small">{t('编辑', 'Edit')}</button>
                  <button class="btn btn-danger btn-small">{t('删除', 'Delete')}</button>
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- Cards/Panels -->
  <section class="demo-section">
    <h2>{t('卡片和面板', 'Cards and Panels')}</h2>
    <div class="card-grid">
      <div class="card">
        <h3>{t('信息卡片', 'Info Card')}</h3>
        <p>{t('这是一个标准的信息卡片，用于显示相关信息。', 'This is a standard info card for displaying related information.')}</p>
        <button class="btn btn-primary">{t('了解更多', 'Learn More')}</button>
      </div>

      <div class="card warning">
        <h3>{t('警告卡片', 'Warning Card')}</h3>
        <p>{t('这是一个警告卡片，用于显示重要提醒。', 'This is a warning card for displaying important reminders.')}</p>
        <button class="btn btn-warning">{t('确认', 'Confirm')}</button>
      </div>

      <div class="card error">
        <h3>{t('错误卡片', 'Error Card')}</h3>
        <p>{t('这是一个错误卡片，用于显示错误信息。', 'This is an error card for displaying error information.')}</p>
        <button class="btn btn-danger">{t('重试', 'Retry')}</button>
      </div>
    </div>
  </section>

  <!-- Notifications -->
  <section class="demo-section">
    <h2>{t('通知样式', 'Notification Styles')}</h2>
    <div class="notification-examples">
      <div class="notification success">
        <span class="notification-icon">✓</span>
        <span class="notification-message">{t('操作成功完成！', 'Operation completed successfully!')}</span>
      </div>

      <div class="notification error">
        <span class="notification-icon">✕</span>
        <span class="notification-message">{t('操作失败，请重试。', 'Operation failed, please try again.')}</span>
      </div>

      <div class="notification warning">
        <span class="notification-icon">⚠</span>
        <span class="notification-message">{t('请注意此重要提醒。', 'Please note this important reminder.')}</span>
      </div>

      <div class="notification info">
        <span class="notification-icon">ℹ</span>
        <span class="notification-message">{t('这是信息性通知。', 'This is an informational notification.')}</span>
      </div>
    </div>
  </section>
</main>

<style>
  .design-system-demo {
    max-width: 1200px;
    margin: 0 auto;
    padding: 2rem;
    font-family: Inter, system-ui, -apple-system, sans-serif;
    line-height: 1.5;
    color: #1f2937;
    background: #ffffff;
  }

  .demo-header {
    text-align: center;
    margin-bottom: 3rem;
    padding-bottom: 2rem;
    border-bottom: 1px solid #e5e7eb;
  }

  .demo-header h1 {
    font-size: 3.2em;
    font-weight: 600;
    margin: 0 0 0.5rem 0;
    color: #1f2937;
  }

  .demo-header p {
    font-size: 1.125rem;
    color: #6b7280;
    margin: 0;
  }

  .demo-section {
    margin-bottom: 3rem;
  }

  .demo-section h2 {
    font-size: 2em;
    font-weight: 600;
    margin: 0 0 1.5rem 0;
    color: #1f2937;
    border-bottom: 2px solid #e5e7eb;
    padding-bottom: 0.5rem;
  }

  /* Color System */
  .color-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
  }

  .color-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
  }

  .color-swatch {
    width: 80px;
    height: 80px;
    border-radius: 8px;
    border: 2px solid #e5e7eb;
  }

  .color-swatch.primary { background: #0b5cab; }
  .color-swatch.success { background: #059669; }
  .color-swatch.warning { background: #f59e0b; }
  .color-swatch.danger { background: #dc2626; }
  .color-swatch.neutral { background: #6b7280; }
  .color-swatch.background { background: #ffffff; border: 2px solid #d1d5db; }

  .color-item span {
    font-size: 0.875rem;
    font-weight: 500;
    color: #374151;
  }

  /* Typography */
  .typography-examples {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .typo-item {
    padding: 1rem;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background: #f9fafb;
  }

  .typo-item h1 { font-size: 3.2em; font-weight: 600; margin: 0; }
  .typo-item h2 { font-size: 2em; font-weight: 600; margin: 0; }
  .typo-item h3 { font-size: 1.5em; font-weight: 600; margin: 0; }
  .body-large { font-size: 1.125rem; font-weight: 400; margin: 0; }
  .body { font-size: 1rem; font-weight: 400; margin: 0; }
  .body-small { font-size: 0.875rem; font-weight: 400; margin: 0; }
  .caption { font-size: 0.75rem; font-weight: 400; margin: 0; }

  /* Buttons */
  .button-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 2rem;
  }

  .button-group {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .button-group h3 {
    font-size: 1.125rem;
    font-weight: 600;
    margin: 0 0 0.5rem 0;
    color: #374151;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    border-radius: 8px;
    border: 1px solid transparent;
    font-size: 0.875rem;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;
    transition: all 0.2s ease;
    text-decoration: none;
    white-space: nowrap;
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-primary {
    background: #0b5cab;
    color: #ffffff;
    border-color: #0b5cab;
  }

  .btn-primary:hover:not(:disabled) {
    background: #0a4a8a;
    border-color: #0a4a8a;
  }

  .btn-secondary {
    background: #ffffff;
    color: #374151;
    border-color: #d1d5db;
  }

  .btn-secondary:hover:not(:disabled) {
    background: #f9fafb;
    border-color: #9ca3af;
  }

  .btn-danger {
    background: #dc2626;
    color: #ffffff;
    border-color: #dc2626;
  }

  .btn-danger:hover:not(:disabled) {
    background: #b91c1c;
    border-color: #b91c1c;
  }

  .btn-warning {
    background: #f59e0b;
    color: #ffffff;
    border-color: #f59e0b;
  }

  .btn-warning:hover:not(:disabled) {
    background: #d97706;
    border-color: #d97706;
  }

  .btn-ghost {
    background: transparent;
    color: #374151;
    border-color: #d1d5db;
  }

  .btn-ghost:hover:not(:disabled) {
    background: #f9fafb;
    border-color: #9ca3af;
  }

  .btn-icon {
    width: 2.5rem;
    height: 2.5rem;
    padding: 0;
    border-radius: 8px;
    font-size: 1rem;
  }

  .btn-small {
    padding: 0.25rem 0.5rem;
    font-size: 0.75rem;
  }

  /* Form Elements */
  .form-examples {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 2rem;
  }

  .form-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .form-group label {
    font-size: 0.875rem;
    font-weight: 500;
    color: #374151;
  }

  fieldset {
    border: none;
    padding: 0;
    margin: 0;
  }

  legend {
    font-size: 0.875rem;
    font-weight: 500;
    color: #374151;
    margin-bottom: 0.5rem;
  }

  .form-input,
  .form-select,
  .form-textarea {
    padding: 0.5rem 0.75rem;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    font-size: 0.875rem;
    font-family: inherit;
    background: #ffffff;
    color: #1f2937;
    transition: all 0.2s ease;
  }

  .form-input:focus,
  .form-select:focus,
  .form-textarea:focus {
    outline: none;
    border-color: #0b5cab;
    box-shadow: 0 0 0 3px rgba(11, 92, 171, 0.1);
  }

  .form-select {
    cursor: pointer;
  }

  .form-textarea {
    resize: vertical;
    min-height: 80px;
  }

  .checkbox-group,
  .radio-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .checkbox-label,
  .radio-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
    font-size: 0.875rem;
    color: #374151;
  }

  .form-checkbox,
  .form-radio {
    width: 1rem;
    height: 1rem;
    cursor: pointer;
    accent-color: #0b5cab;
  }

  /* Chips */
  .chip-examples {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .status-chip {
    display: inline-flex;
    align-items: center;
    padding: 0.25rem 0.5rem;
    border-radius: 12px;
    border: 1px solid;
    font-size: 0.75rem;
    font-weight: 500;
    white-space: nowrap;
  }

  .status-chip.inline {
    font-size: 0.7rem;
    padding: 0.15rem 0.4rem;
  }

  .filter-chip {
    display: inline-flex;
    align-items: center;
    padding: 0.35rem 0.6rem;
    border: 2px solid #e1e4e8;
    border-radius: 20px;
    background: #ffffff;
    color: #24292f;
    font-size: 0.9rem;
    cursor: pointer;
    transition: all 0.15s ease;
    user-select: none;
  }

  .filter-chip:hover {
    border-color: #a3a9b0;
    background: #f6f8fa;
  }

  .filter-chip.selected {
    border-color: #0b5cab;
    background: #ddf4ff;
    color: #0b5cab;
    font-weight: 600;
  }

  /* Tables */
  .table-container {
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    overflow: hidden;
    background: #ffffff;
  }

  .data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.875rem;
  }

  .data-table th,
  .data-table td {
    padding: 0.75rem 1rem;
    border-bottom: 1px solid #e5e7eb;
    border-right: 1px solid #e5e7eb;
    text-align: left;
    vertical-align: middle;
  }

  .data-table th:last-child,
  .data-table td:last-child {
    border-right: none;
  }

  .data-table th {
    background: #f8fafc;
    font-weight: 600;
    color: #374151;
    position: sticky;
    top: 0;
  }

  .data-table tbody tr:last-child td {
    border-bottom: none;
  }

  .boolean-checkbox {
    width: 1.25rem;
    height: 1.25rem;
    cursor: not-allowed;
    accent-color: #059669;
  }

  .action-buttons {
    display: flex;
    gap: 0.5rem;
  }

  /* Cards */
  .card-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
  }

  .card {
    padding: 1.5rem;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }

  .card h3 {
    font-size: 1.25rem;
    font-weight: 600;
    margin: 0 0 0.5rem 0;
    color: #1f2937;
  }

  .card p {
    margin: 0 0 1rem 0;
    color: #6b7280;
  }

  .card.warning {
    border-color: #f59e0b;
    background: #fefce8;
  }

  .card.error {
    border-color: #dc2626;
    background: #fef2f2;
  }

  /* Notifications */
  .notification-examples {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .notification {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.875rem 1rem;
    border-radius: 8px;
    background: #ffffff;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    border-left: 4px solid;
  }

  .notification.success {
    border-left-color: #059669;
  }

  .notification.success .notification-icon {
    color: #059669;
  }

  .notification.error {
    border-left-color: #dc2626;
  }

  .notification.error .notification-icon {
    color: #dc2626;
  }

  .notification.warning {
    border-left-color: #f59e0b;
  }

  .notification.warning .notification-icon {
    color: #f59e0b;
  }

  .notification.info {
    border-left-color: #0b5cab;
  }

  .notification.info .notification-icon {
    color: #0b5cab;
  }

  .notification-icon {
    flex-shrink: 0;
    width: 1.25rem;
    height: 1.25rem;
    font-size: 1rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .notification-message {
    flex: 1;
    color: #1f2937;
    font-size: 0.875rem;
    line-height: 1.4;
  }
</style>
