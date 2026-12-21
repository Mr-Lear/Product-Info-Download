'use strict';

const $ = selector => document.querySelector(selector);
const form = $('#form');
const workspace = $('#editor');
const parts = {};
let root, manifest, snapshot, items;
let selected = -1;
let dirty = false;
let busy = false;
let previewUrl;

const formats = {
  image: ['png', 'jpg', 'jpeg', 'webp', 'avif'],
  spec: ['pdf'],
  software: ['zip', '7z', 'rar', 'exe', 'msi', 'dmg', 'tar.gz', 'deb', 'appimage']
};

function report(message, error = false) {
  const status = $('#status');
  status.textContent = message;
  status.hidden = !message;
  status.classList.toggle('error', error);
  if (message) status.scrollIntoView({block:'nearest'});
}

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function version(file) {
  return file?.version ? String(file.version).replace(/^(?!v)/i, 'V') : '';
}

function input(id) {
  return $('#' + id).value.trim();
}

function buildResource(type, title) {
  const panel = $('#resource').content.firstElementChild.cloneNode(true);
  panel.querySelector('strong').textContent = title;
  const controls = {};
  for (const node of panel.querySelectorAll('[data-role]')) {
    controls[node.dataset.role] = node;
    if (!node.labels?.length) node.setAttribute('aria-label', title + (node.type === 'url' ? '链接' : '文件'));
  }
  controls.upload.accept = formats[type].map(ext => '.' + ext).join(',');
  controls.sync = () => {
    const external = controls.source.value === 'external';
    controls.upload.hidden = external;
    controls.url.hidden = !external;
    controls.upload.disabled = external || controls.drop.checked;
    controls.url.disabled = !external || controls.drop.checked;
    controls.url.required = external && !controls.drop.checked;
    controls.source.disabled = controls.version.disabled = controls.drop.checked;
  };
  controls.source.onchange = controls.drop.onchange = controls.sync;
  parts[type] = controls;
  $('#resources').append(panel);
}
buildResource('spec', '产品规格书 · PDF');
buildResource('software', '上位机软件');

function fillResource(type, file) {
  const c = parts[type];
  const external = /^https:\/\//i.test(file?.url || '');
  c.current.textContent = file ? '当前文件　' + file.url : '暂无文件，可稍后补充';
  c.source.value = external ? 'external' : 'local';
  c.drop.parentElement.hidden = !file;
  c.version.value = file?.version || '';
  c.url.value = external ? file.url : '';
  c.sync();
}

function updatePicture() {
  const photo = $('#photo');
  const current = items[selected];
  const path = current?.sample ? '' : current?.image;
  const removed = $('#dropImage').checked;
  $('#image').disabled = removed;
  $('#dropImage').parentElement.hidden = !path;
  $('#imageInfo').textContent = path ? '当前图片　' + path : '支持 JPG、PNG、WebP、AVIF';
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  const newFile = $('#image').files[0];
  previewUrl = newFile && URL.createObjectURL(newFile);
  const src = previewUrl || path;
  photo.hidden = removed || !src;
  photo.removeAttribute('src');
  if (!photo.hidden) photo.src = src;
}
$('#photo').onerror = () => { $('#photo').hidden = true; };
$('#image').onchange = $('#dropImage').onchange = updatePicture;

function renderList() {
  const list = $('#items');
  list.replaceChildren();
  items.forEach((item, i) => {
    const button = document.createElement('button');
    button.textContent = item.name;
    const model = document.createElement('small');
    model.textContent = (item.model || item.category || item.updated) + (item.sample ? '  ·  示例' : '');
    button.append(model);
    button.setAttribute('aria-current', i === selected);
    button.onclick = () => selectItem(i);
    list.append(button);
  });
  const categories = new Set(items.map(p => p.category).filter(Boolean));
  $('#groups').replaceChildren(...Array.from(categories, name => new Option(name, name)));
}

function selectItem(index) {
  if (busy || (dirty && !confirm('要放弃本次未保存的编辑吗？'))) return;
  selected = index;
  dirty = false;
  form.reset();
  report('');
  const item = items[index];
  const data = item?.sample ? null : item;
  $('#action').textContent = !item ? '新增产品' : item.sample ? '替换示例产品' : '编辑产品';
  $('#hint').hidden = !item?.sample;
  $('#remove').hidden = !item;
  $('#name').value = data?.name || '';
  $('#model').value = data?.model || '';
  $('#group').value = data?.category || '';
  $('#date').value = today();
  fillResource('spec', data?.spec);
  fillResource('software', data?.software);
  updatePicture();
  renderList();
}
$('#create').onclick = () => selectItem(-1);
form.addEventListener('input', () => { dirty = true; });
window.addEventListener('beforeunload', event => {
  if (dirty || busy) { event.preventDefault(); event.returnValue = true; }
});

async function readManifest(handle) {
  return (await handle.getFile()).text();
}

async function connect() {
  try {
    const dir = await window.showDirectoryPicker({mode:'readwrite'});
    const handle = await dir.getFileHandle('products.js');
    const text = await readManifest(handle);
    const match = text.match(/^\s*window\.PRODUCTS\s*=\s*(\[[\s\S]*\])\s*;?\s*$/);
    if (!match) throw new Error('products.js 格式有误，请核对清单。');
    const data = JSON.parse(match[1]);
    if (!data.every(p => p && typeof p.name === 'string' && typeof p.model === 'string' && /^[a-z0-9_-]+$/i.test(p.id))) {
      throw new Error('产品清单缺少有效的 id、名称或型号。');
    }
    root = dir;
    manifest = handle;
    snapshot = text;
    items = data;
    $('#start').hidden = true;
    workspace.hidden = false;
    selectItem(items.length ? 0 : -1);
  } catch (e) {
    if (e.name === 'AbortError') return;
    report(e.name === 'NotFoundError' ? '请选择包含 products.js 的仓库根目录。' : '无法读取仓库。' + e.message, true);
  }
}

if (!['file:', 'http:'].includes(location.protocol) ||
    (location.protocol !== 'file:' && !['localhost', '127.0.0.1'].includes(location.hostname))) {
  $('#start').textContent = '维护工具仅在本地使用。请在本机仓库中打开 manage.html。';
} else if (!window.showDirectoryPicker) {
  $('#connect').hidden = true;
  report('请使用桌面版 Edge 或 Chrome 打开此页，也可按 README 手工编辑 products.js。', true);
} else {
  $('#connect').onclick = connect;
}

function extension(file, type) {
  if (file.size > 100 * 1024 * 1024) {
    throw new Error(type === 'image' ? '请将产品图片压缩到 100 MiB 以内。' :
      '文件超过 GitHub 普通仓库的 100 MiB 限制，请上传至 Releases，然后切换到外部链接。');
  }
  const ext = formats[type].find(s => file.name.toLowerCase().endsWith('.' + s));
  if (!ext || !file.size) throw new Error('文件为空或格式不支持：' + file.name + '。支持 ' + formats[type].join('、'));
  return ext;
}

function chooseResource(type, original, plan) {
  const c = parts[type];
  if (c.drop.checked) return null;
  const version = c.version.value.trim();
  if (c.source.value === 'external') {
    const url = new URL(c.url.value.trim());
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('请使用不含账号和密码的 HTTPS 公开链接。');
    return {url: url.href, version};
  }
  const file = c.upload.files[0];
  if (file) return {url: plan(type, file), version, bytes:file.size};
  if (original && !/^https:/i.test(original.url)) return {...original, version};
  if (original || version) throw new Error('请为' + (type === 'spec' ? '规格书' : '上位机软件') + '选择本地文件，或改用外部链接。');
  return null;
}

async function write(handle, content) {
  const writer = await handle.createWritable();
  try {
    await writer.write(content);
    await writer.close();
  } catch (e) {
    await writer.abort().catch(() => {});
    throw e;
  }
}

async function assertUnchanged() {
  if (await readManifest(manifest) !== snapshot) {
    throw new Error('清单已在其他地方更改。请重新打开此页，读取新清单后再编辑。');
  }
}

async function commitCatalog(next, index, uploads = []) {
  await assertUnchanged();
  if (uploads.length) {
    const dir = await root.getDirectoryHandle('files', {create:true});
    const folder = await dir.getDirectoryHandle(next[index].id, {create:true});
    for (const {filename, file} of uploads) {
      const dest = await folder.getFileHandle(filename, {create:true});
      await write(dest, file);
      if ((await dest.getFile()).size !== file.size) throw new Error('文件复制未完成，请检查 ' + filename);
    }
    await assertUnchanged();
  }
  const text = 'window.PRODUCTS = ' + JSON.stringify(next, null, 2) + ';\n';
  await write(manifest, text);
  snapshot = text;
  items = next;
  dirty = busy = false;
  selectItem(index);
  report('已保存到本地。请预览下载页，确认无误后用 Git 提交并推送变更。');
}

async function save() {
  const name = input('name');
  const model = input('model');
  if (!name) throw new Error('请填写产品名称。');
  if (model && items.some((p, i) => i !== selected && p.model.toLowerCase() === model.toLowerCase())) {
    throw new Error('型号已存在，请编辑对应产品或使用其他型号。');
  }
  const old = items[selected]?.sample ? null : items[selected];
  const slug = model.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 36) || 'product';
  const key = crypto.randomUUID().slice(0, 8);
  const id = old?.id || slug + '-' + key;
  const uploads = [];
  function plan(type, file) {
    const filename = slug + '-' + type + '-' + key + '.' + extension(file, type);
    uploads.push({filename, file});
    return 'files/' + id + '/' + filename;
  }
  const file = $('#image').files[0];
  const image = $('#dropImage').checked ? '' : file ? plan('image', file) : old?.image || '';
  const spec = chooseResource('spec', old?.spec, plan);
  const software = chooseResource('software', old?.software, plan);
  const updated = input('date');
  const notes = input('notes');
  const entry = {
    date: updated, note: notes || (old ? '更新产品资料' : '新增产品'),
    spec: version(spec), software: version(software)
  };
  const product = {
    id, name, model, image, category: input('group'), updated, spec, software,
    notes, history:[entry, ...(old?.history || [])]
  };
  const next = items.slice();
  const index = selected === -1 ? next.length : selected;
  next[index] = product;
  await commitCatalog(next, index, uploads);
}

async function perform(operation) {
  if (busy) return;
  busy = true;
  $('#fields').disabled = true;
  report('正在保存…');
  try {
    await operation();
  } catch (e) {
    report('保存失败。' + e.message, true);
  } finally {
    $('#fields').disabled = busy = false;
  }
}
form.onsubmit = event => {
  event.preventDefault();
  perform(save);
};
$('#remove').onclick = () => {
  if (!items[selected] || !confirm('从产品列表移除「' + items[selected].name + '」及其更新记录？本地附件仍会保留。')) return;
  const next = items.filter((_, i) => i !== selected);
  perform(() => commitCatalog(next, Math.min(selected, next.length - 1)));
};
