"""为小砚制作私下交接包。只使用 Python 标准库，打包后逐一读回核对。"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
GAME = ROOT / 'hongqiangxu'
GUIDE = """《红墙序》  ·  离线初版
{entry}

一　开始
请使用支持运行本地网页的浏览器。聊天窗口和手机文件管理器可能只显示文件内容。打开较慢时稍等片刻。无需注册、联网或填写密钥。

二　第一旬
点「开新档」选定名字、出身、志向和帝王性情。入宫后，手指左右滑动住处长景，领取本月份例。点宫门去六宫找人，回住处点床榻过旬。对白中轻点画面继续。各面板的问号可重看提示。音乐和整句显示在设置里。

三　先留一份自己的进度
本作有自动档和六个手动档。在设置中的存档页导出 JSON。换设备、移动网页、切换打开方式或清理浏览器之前先导出。有些浏览器不允许本地网页永久保存，或会清理缓存。

只有《红墙序》同版存档可以导入。导入替换本作的自动档，并记录档内已得成就和结局。验收进度建议放在另一个浏览器配置。未确认的试穿、弹窗和小游戏手势不会逐帧保存，重读可回到已立项的题目。

本包供内部验收，资源版本为 {version}。请保留原件及游戏内随附的字库许可。
"""
ENTRY = {
    'offline': '解压后，用完整浏览器打开 hongqiangxu.html。图像、字库和音轨已随这一个文件内嵌。',
    'static': '请完整解压，保持目录层级。用浏览器打开 hongqiangxu/index.html。若在本机开静态服务，保留 /hongqiangxu/ 子目录，等设置中的离线资源显示就绪后再关服务。',
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def files_at(folder):
    for p in sorted(folder.rglob('*')):
        if p.is_symlink():
            raise ValueError('不要打包符号链接 ' + str(p))
        if p.is_file():
            yield p


def pack(destination, records, verify_dir=None):
    checks = {}
    with ZipFile(destination, 'x', ZIP_DEFLATED, compresslevel=7) as z:
        for name, path in records:
            rel = Path(name)
            if rel.is_absolute() or '..' in rel.parts or name in checks:
                raise ValueError(name)
            data = path if isinstance(path, bytes) else path.read_bytes()
            z.writestr(name, data)
            checks[name] = digest(data)
    with ZipFile(destination) as z:
        if z.testzip() is not None or sorted(z.namelist()) != sorted(checks):
            raise ValueError(destination)
        for name, expected in checks.items():
            data = z.read(name)
            if digest(data) != expected:
                raise ValueError(name)
            if verify_dir:
                out = verify_dir / name
                out.parent.mkdir(parents=True, exist_ok=True)
                with out.open('xb') as f:
                    f.write(data)
    print(destination.name, len(checks), '项已读回', destination.stat().st_size, 'bytes')


def games(result, dest, check):
    build = result / 'build'
    out = subprocess.check_output(['node', 'tools/hqx/pack.mjs'], cwd=ROOT, text=True)
    version = out.strip().split()[-1]
    if version != json.loads((result / 'result.json').read_text('utf-8'))['package']['version']:
        raise ValueError('构建与本次测试版本不符')
    source = {p.relative_to(GAME).as_posix(): digest(p.read_bytes()) for p in files_at(GAME)}
    actual = {p.relative_to(build / 'hongqiangxu').as_posix(): digest(p.read_bytes())
              for p in files_at(build / 'hongqiangxu')}
    if source != actual:
        raise ValueError('目录版与受测源码不一致')
    one = build / 'hongqiangxu.html'
    subprocess.run(['node', '--input-type=module', '-e', """
        import {standalone} from './tools/hqx/pack.mjs';
        import {readFileSync} from 'node:fs';
        if(standalone()!==readFileSync(process.argv[1],'utf8'))throw Error('单文件与受测源码不一致');
    """, str(one)], cwd=ROOT, check=True)
    for k, entry in ENTRY.items():
        items = [(one.name, one)] if k == 'offline' else [
            (p.relative_to(build).as_posix(), p) for p in files_at(build / 'hongqiangxu')]
        guide = GUIDE.format(entry=entry, version=version).replace('\n', '\r\n').encode('utf-8-sig')
        items.append((('单文件' if k == 'offline' else '目录版') + '如何开始.txt', guide))
        pack(dest / ('hongqiangxu-' + k + '.zip'), items, check)


def review(result, dest):
    status = json.loads((result / 'result.json').read_text('utf-8'))
    if not status['ok'] or status['mode'] != 'full':
        raise ValueError('需要完整验收记录')
    docs = ROOT / 'docs'
    reports = docs / '红墙序验收数据'
    if (reports / 'result.json').read_bytes() != (result / 'result.json').read_bytes():
        raise ValueError('验收数据不是本轮记录')
    items = [(p.relative_to(ROOT).as_posix(), p) for p in (
        [ROOT / 'README.md', ROOT / '红墙序开发日志.md', docs / '游戏文案写作规范.md'] +
        sorted(docs.glob('红墙序*.md')) + list(files_at(reports)) + list(files_at(ROOT / '验收存档')))]
    for p in files_at(result / 'logs'):
        if p.suffix == '.log':
            data = p.read_text('utf-8').replace(str(result), '.').replace(str(ROOT), '.')
            items.append(('运行日志/' + p.name, data.encode('utf-8')))
    for p in files_at(result / 'browser'):
        if p.suffix == '.png':
            items.append(('浏览器画面/' + p.relative_to(result / 'browser').as_posix(), p))
    if (result / '验收手册.html').is_file():
        items.append(('验收手册.html', result / '验收手册.html'))
    pack(dest / 'hongqiangxu-saves.zip', [(key, p) for key, p in items if key.startswith('验收存档/')])
    pack(dest / 'hongqiangxu-check.zip', items)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('task', choices=['games', 'review', 'hashes'])
    cli.add_argument('results', type=Path)
    cli.add_argument('output', type=Path)
    cli.add_argument('--extract', type=Path, help='将游戏包解到空目录，用于磁盘复验')
    opts = cli.parse_args()
    result, dest = opts.results.resolve(), opts.output.resolve()
    if dest.is_relative_to(GAME):
        raise ValueError('交接目录不可在游戏包内')
    dest.mkdir(exist_ok=True, parents=True)
    if opts.task == 'games':
        if opts.extract and opts.extract.exists() and any(opts.extract.iterdir()):
            raise ValueError('请指定新的解压目录')
        games(result, dest, opts.extract)
    elif opts.task == 'review':
        review(result, dest)
    else:
        with (dest / 'SHA256SUMS.txt').open('x', encoding='ascii') as f:
            for key in ['offline', 'static', 'saves', 'check']:
                p = dest / ('hongqiangxu-' + key + '.zip')
                f.write(digest(p.read_bytes()) + '  ' + p.name + '\n')
            guide = dest / 'hongqiangxu-guide.html'
            if guide.is_file():
                f.write(digest(guide.read_bytes()) + '  ' + guide.name + '\n')


if __name__ == '__main__':
    main()
