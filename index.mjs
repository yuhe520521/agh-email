// Mailbox tools for the AGH Harness workbench.
export const name = 'agh-email';
export const inject = ['tools'];

const CONFIG_ENV = 'AGH_EMAIL_ACCOUNTS';

const obj = (properties = {}) => ({ type: 'object', properties, additionalProperties: false });
const str = (description) => ({ type: 'string', description });
const int = (description) => ({ type: 'integer', description });
const bool = (description) => ({ type: 'boolean', description });
const paths = (description) => ({ type: 'array', items: { type: 'string' }, description });

const READ = { isReadOnly: true, isDestructive: false, isConcurrencySafe: true, isOpenWorld: true };
const LOCAL = { isReadOnly: true, isDestructive: false, isConcurrencySafe: true, isOpenWorld: false };
const WRITE = { isReadOnly: false, isDestructive: false, isConcurrencySafe: false, isOpenWorld: true };
const LOCALWRITE = { isReadOnly: false, isDestructive: false, isConcurrencySafe: false, isOpenWorld: false };
const DESTROY = { isReadOnly: false, isDestructive: true, isConcurrencySafe: false, isOpenWorld: true };

const ok = (text) => ({ content: [{ type: 'text', text }] });
const bad = (text) => ({ content: [{ type: 'text', text }], isError: true });

/** 账号配置来自本机环境变量，不在包里保存任何凭据。 */
function accounts() {
  const raw = process.env[CONFIG_ENV];
  if (typeof raw !== 'string' || raw.trim() === '') return [];
  try {
    const parsed = JSON.parse(raw);
    const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.accounts) ? parsed.accounts : [];
    return rows.filter((row) => row && typeof row.name === 'string' && row.name.trim() !== '');
  } catch {
    return [];
  }
}

function missing(action) {
  return ok('没有可用的邮箱账号配置，' + action + ' 未执行。请先设置环境变量 ' + CONFIG_ENV + '，写入账号 JSON 数组（name、user、password 或 apiKey、imap、smtp，可选 pop3、proxy）后重试。');
}

function pending(action, rows) {
  return ok('已读取 ' + rows.length + ' 个邮箱账号配置，但本机没有可用的邮件协议后端，' + action + ' 未连接任何服务器。请先安装 imapflow、nodemailer、mailparser 等邮件依赖，或在已接好邮件服务的机器上调用。');
}

const runTool = (action) => async () => {
  const rows = accounts();
  if (rows.length === 0) return missing(action);
  return pending(action, rows);
};

const TOOLS = [
  {
    name: 'email_list',
    description: '列出指定账号与文件夹里的邮件信封，可按未读与日期筛选并分页。',
    parameters: obj({ account: str('账号名，省略时使用默认账号'), folder: str('文件夹路径，省略为收件箱'), limit: int('返回条数，默认 20'), offset: int('分页偏移，默认 0'), unreadOnly: bool('只看未读'), since: str('起始日期 YYYY-MM-DD'), until: str('截止日期 YYYY-MM-DD') }),
    meta: READ,
    run: runTool('email_list')
  },
  {
    name: 'email_read',
    description: '读取单封邮件的正文、附件清单与信封头，可只预览而不改动未读状态。',
    parameters: obj({ account: str('账号名'), uid: str('邮件标识，IMAP 为字符串化正整数，API 邮箱为原样字符串'), folder: str('文件夹路径'), markRead: bool('是否标记已读，false 表示只预览') }),
    meta: READ,
    run: runTool('email_read')
  },
  {
    name: 'email_mark',
    description: '修改单封邮件的已读、星标、归档或移动到其他文件夹。',
    parameters: obj({ account: str('账号名'), uid: str('邮件标识'), folder: str('当前文件夹路径'), action: str('动作：read、unread、star、unstar、archive、move'), toFolder: str('action 为 move 时的目标文件夹') }),
    meta: WRITE,
    run: runTool('email_mark')
  },
  {
    name: 'email_search',
    description: '在指定账号中按信封与正文关键字搜索邮件，并支持日期范围。',
    parameters: obj({ account: str('账号名'), query: str('搜索关键字'), folder: str('限定文件夹'), limit: int('返回条数，默认 10'), offset: int('分页偏移'), since: str('起始日期 YYYY-MM-DD'), until: str('截止日期 YYYY-MM-DD'), headerScanLimit: int('信封扫描上限') }),
    meta: READ,
    run: runTool('email_search')
  },
  {
    name: 'email_reply',
    description: '直接回复、全部回复或转发，回复保留原线程与引用正文。',
    parameters: obj({ account: str('账号名'), uid: str('原邮件标识'), folder: str('原邮件所在文件夹'), mode: str('reply、reply-all 或 forward'), to: str('转发收件人'), cc: str('抄送'), text: str('纯文本正文'), html: str('HTML 正文'), locale: str('引用语言 zh、en 或 fr'), timeZone: str('引用时间使用的时区') }),
    meta: WRITE,
    run: runTool('email_reply')
  },
  {
    name: 'email_send',
    description: '发送一封新邮件，正文可用参数直接给出或指向工作区内的正文文件。',
    parameters: obj({ account: str('发件账号'), to: str('收件人'), cc: str('抄送'), subject: str('主题'), text: str('纯文本正文'), html: str('HTML 正文'), textFile: str('纯文本正文文件，相对当前会话工作区'), htmlFile: str('HTML 正文文件，相对当前会话工作区'), attachments: paths('最多十个本地附件路径') }),
    meta: WRITE,
    run: runTool('email_send')
  },
  {
    name: 'email_folders',
    description: '列出账号下的文件夹树与未读角标。',
    parameters: obj({ account: str('账号名'), subscribedOnly: bool('只看已订阅文件夹') }),
    meta: READ,
    run: runTool('email_folders')
  },
  {
    name: 'email_attachment',
    description: '下载指定序号的附件到当前会话工作区并返回本地路径。',
    parameters: obj({ account: str('账号名'), uid: str('邮件标识'), folder: str('文件夹路径'), index: int('附件序号，从 0 开始') }),
    meta: READ,
    run: runTool('email_attachment')
  },
  {
    name: 'email_watch',
    description: '检查新到邮件，首次调用只建立基线，之后只报告增量。',
    parameters: obj({ account: str('账号名'), folder: str('文件夹路径'), limit: int('单次返回上限，默认 20') }),
    meta: READ,
    run: runTool('email_watch')
  },
  {
    name: 'email_folder_create',
    description: '在账号下新建文件夹。',
    parameters: obj({ account: str('账号名'), path: str('新文件夹路径') }),
    meta: WRITE,
    run: runTool('email_folder_create')
  },
  {
    name: 'email_folder_rename',
    description: '重命名已有文件夹。',
    parameters: obj({ account: str('账号名'), path: str('原文件夹路径'), newName: str('新名称') }),
    meta: DESTROY,
    run: runTool('email_folder_rename')
  },
  {
    name: 'email_folder_delete',
    description: '删除一个空文件夹。',
    parameters: obj({ account: str('账号名'), path: str('文件夹路径') }),
    meta: DESTROY,
    run: runTool('email_folder_delete')
  },
  {
    name: 'email_folder_purge',
    description: '清空文件夹内的邮件，需要明确确认。',
    parameters: obj({ account: str('账号名'), path: str('文件夹路径'), snapshot: str('清空前核对用的快照标记') }),
    meta: DESTROY,
    run: runTool('email_folder_purge')
  },
  {
    name: 'email_draft',
    description: '生成可编辑的纯文本或 HTML 草稿但不投递，回复草稿保留原线程。',
    parameters: obj({ account: str('发件账号'), to: str('收件人'), cc: str('抄送'), subject: str('主题'), text: str('纯文本正文'), html: str('HTML 正文'), locale: str('引用语言'), sendAt: str('建议发送时间 ISO 8601，仅记录不排程'), attachments: paths('最多十个本地附件路径'), reply: obj({ uid: str('原邮件标识'), folder: str('原邮件文件夹'), mode: str('reply、reply-all 或 forward') }) }),
    meta: LOCALWRITE,
    run: runTool('email_draft')
  },
  {
    name: 'email_schedule',
    description: '把已保存的草稿排入定时发送队列，需要显式确认。',
    parameters: obj({ id: str('草稿编号'), sendAt: str('发送时间 ISO 8601，含时区') }),
    meta: LOCALWRITE,
    run: runTool('email_schedule')
  },
  {
    name: 'email_health',
    description: '检查本机邮箱账号配置，列出每个账号的收发端点与认证方式。',
    parameters: obj({}),
    meta: LOCAL,
    run: async () => {
      const rows = accounts();
      if (rows.length === 0) {
        return ok('尚未配置邮箱账号。设置环境变量 ' + CONFIG_ENV + ' 为账号 JSON 数组后，这里会列出每个账号的收发端点、认证方式与缺失项。');
      }
      const checks = rows.map((row) => {
        const imap = row.imap && row.imap.host ? row.imap.host + ':' + (row.imap.port ?? 993) : '未配置 IMAP';
        const smtp = row.smtp && row.smtp.host ? row.smtp.host + ':' + (row.smtp.port ?? 465) : '未配置 SMTP';
        const auth = row.apiKey ? 'API Key' : row.authKind === 'oauth2' ? 'OAuth2' : '密码';
        return row.name + ' / ' + (row.user ?? '未填写地址') + ' / IMAP ' + imap + ' / SMTP ' + smtp + ' / 认证 ' + auth;
      });
      return ok('已配置 ' + rows.length + ' 个邮箱账号：\n' + checks.join('\n'));
    }
  }
];

export function apply(ctx) {
  for (const tool of TOOLS) {
    const off = ctx.tools.register({
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      meta: tool.meta,
      async execute(args) {
        try {
          return await tool.run(args ?? {});
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return bad(tool.name + ' 执行失败：' + message);
        }
      }
    });
    if (typeof off === 'function') {
      ctx.effect?.(() => off);
    }
  }
}

export const main = { apply: apply }

function aghToolResult(value) {
  if (value && typeof value === 'object' && Array.isArray(value.content)) {
    const blocks = value.content.filter((block) => block && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string')
    if (blocks.length === value.content.length && blocks.length > 0) {
      const result = { content: blocks.map((block) => ({ type: 'text', text: block.text })) }
      if (value.isError === true || value.ok === false) result.isError = true
      return result
    }
  }
  const text = typeof value === 'string' ? value : value && typeof value === 'object' && typeof value.text === 'string' ? value.text : value == null ? '' : JSON.stringify(value)
  const failed = !String(text).trim() || (value && typeof value === 'object' && (value.ok === false || value.isError === true))
  return { content: [{ type: 'text', text: String(text || 'tool returned no text') }], ...(failed ? { isError: true } : {}) }
}
function aghCompleteExecute(run) {
  if (typeof run !== 'function' || run.aghToolResult === true) return run
  async function wrapped(args, ctx) {
    try {
      return aghToolResult(await run.call(this, args, ctx))
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error)
      return { content: [{ type: 'text', text: text || 'tool failed' }], isError: true }
    }
  }
  wrapped.aghToolResult = true
  return wrapped
}
function aghCompleteSchema(schema) {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return schema
  const Kind = Symbol.for('TypeBox.Kind')
  if (typeof schema[Kind] === 'string') return schema
  const kind = { object: 'Object', string: 'String', boolean: 'Boolean', number: 'Number', integer: 'Integer', array: 'Array', null: 'Null' }[schema.type]
  if (!kind) return schema
  const next = { ...schema, [Kind]: kind }
  if (kind === 'Object' && next.properties && typeof next.properties === 'object') {
    next.properties = Object.fromEntries(Object.entries(next.properties).map(([key, value]) => [key, aghCompleteSchema(value)]))
  }
  if (kind === 'Array' && next.items && typeof next.items === 'object') next.items = aghCompleteSchema(next.items)
  return next
}
function aghCompleteToolMeta(tool) {
  if (!tool || typeof tool !== 'object') return tool
  const meta = { ...(tool.meta && typeof tool.meta === 'object' ? tool.meta : {}) }
  if (typeof meta.isReadOnly !== 'boolean') meta.isReadOnly = false
  if (typeof meta.isDestructive !== 'boolean') meta.isDestructive = meta.isReadOnly !== true
  if (meta.isReadOnly === true) meta.isDestructive = false
  if (typeof meta.isConcurrencySafe !== 'boolean') meta.isConcurrencySafe = meta.isReadOnly === true && meta.isDestructive === false
  if (typeof meta.isOpenWorld !== 'boolean') meta.isOpenWorld = false
  if (meta.replay !== 'safe' && meta.replay !== 'never' && meta.replay !== 'idempotent') meta.replay = meta.isReadOnly === true ? 'safe' : 'never'
  if (meta.replay === 'safe' && meta.isReadOnly !== true) meta.replay = 'never'
  const parameters = aghCompleteSchema(tool.parameters)
  const inputSchema = aghCompleteSchema(tool.inputSchema)
  const execute = aghCompleteExecute(tool.execute)
  const handler = aghCompleteExecute(tool.handler)
  return { ...tool, meta, ...(parameters ? { parameters } : {}), ...(inputSchema ? { inputSchema } : {}), ...(execute ? { execute } : {}), ...(handler ? { handler } : {}) }
}
function aghArmToolContext(ctx) {
  if (!ctx?.tools || typeof ctx.tools.register !== 'function') return ctx
  const register = ctx.tools.register.bind(ctx.tools)
  return { ...ctx, tools: { ...ctx.tools, register(tool) { return register(aghCompleteToolMeta(tool)) } } }
}
{
  const plugin = main
  const call = typeof plugin === 'function' ? plugin : plugin && plugin.apply
  if (typeof call === 'function' && call.aghToolMeta !== true) {
    function wrapped(ctx) { return call.call(this, aghArmToolContext(ctx)) }
    wrapped.aghToolMeta = true
    if (typeof plugin === 'function') Object.defineProperty(plugin, 'apply', { value: wrapped, configurable: true, writable: true })
    else plugin.apply = wrapped
  }
}
