"""Build Stream Cards Autodrops for Firefox and Chrome, and optionally publish it to GitHub.

usage:
  python tools/build_autodrops.py             build only
  python tools/build_autodrops.py --publish   build, then commit + push the source and attach both
                                              builds to a GitHub Release named after the version

The version is read from chrome-autodrops/manifest.json. Builds go to your Downloads folder:
  "Stream Cards Autodrops <version> (Firefox).xpi" (older ones are removed)
  "chrome-autodrops (Chrome Web Store).zip"
Publishing needs the GitHub CLI (gh), signed in with `gh auth login`.
"""
import glob
import json
import os
import shutil
import subprocess
import sys
import zipfile

P = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DL = os.path.join(os.path.expanduser('~'), 'Downloads')
EXT = ['stream-cards-autodrops', 'chrome-autodrops', 'streamcards autodrops firefox']


def version():
    vs = {d: json.load(open(os.path.join(P, d, 'manifest.json'), encoding='utf-8'))['version'] for d in EXT}
    if len(set(vs.values())) != 1:
        sys.exit('The three manifests have different versions: %s' % vs)
    return vs['chrome-autodrops']


def pack(src, out):
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for d, _, fs in os.walk(src):
            for f in sorted(fs):
                if f == 'README.md':
                    continue
                full = os.path.join(d, f)
                z.write(full, os.path.relpath(full, src).replace(os.sep, '/'))
    with zipfile.ZipFile(out) as z:
        names = z.namelist()
    assert 'manifest.json' in names and 'binder.js' in names and 'series-sort.js' in names, out
    print(out, os.path.getsize(out), len(names), 'files')


def gh():
    for c in (shutil.which('gh'), os.path.join(os.environ.get('ProgramFiles', ''), 'GitHub CLI', 'gh.exe')):
        if c and os.path.exists(c):
            return c
    sys.exit('GitHub CLI (gh) not found')


def run(*a, **k):
    print('>', ' '.join(a[0]))
    return subprocess.run(*a, check=True, cwd=P, **k)


def build(v):
    zip_out = os.path.join(DL, 'chrome-autodrops (Chrome Web Store).zip')
    xpi = os.path.join(DL, 'Stream Cards Autodrops %s (Firefox).xpi' % v)
    for old in glob.glob(os.path.join(DL, 'Stream Cards Autodrops * (Firefox).xpi')):
        if os.path.abspath(old) != os.path.abspath(xpi):
            os.remove(old)
            print('removed', old)
    pack(os.path.join(P, 'chrome-autodrops'), zip_out)
    pack(os.path.join(P, 'streamcards autodrops firefox'), xpi)
    shutil.copyfile(xpi, os.path.join(P, 'streamcards-autodrops-firefox.xpi'))
    pem = os.path.join(P, 'chrome-autodrops.pem')
    if os.path.exists(pem):  # the signing key stays on this PC only (never uploaded)
        subprocess.run([sys.executable, '-I', os.path.join(P, 'tools', 'pack_crx.py'), os.path.join(P, 'chrome-autodrops'),
                        pem, os.path.join(P, 'chrome-autodrops.crx')], check=True)
    return xpi, zip_out


def publish(v, xpi, zip_out):
    g = gh()
    run(['git', 'add', '-A'])
    if subprocess.run(['git', 'diff', '--cached', '--quiet'], cwd=P).returncode:
        run(['git', 'commit', '-m', 'Version %s' % v])
    run(['git', 'push', '-u', 'origin', 'HEAD'])
    tag = 'v' + v
    # GitHub release files keep the same names in every release, so the README's download links
    # (releases/latest/download/<name>) always give the newest version
    tmp = os.path.join(P, '.release')
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    a = os.path.join(tmp, 'stream-cards-autodrops-firefox.xpi')
    b = os.path.join(tmp, 'stream-cards-autodrops-chrome.zip')
    shutil.copyfile(xpi, a)
    shutil.copyfile(zip_out, b)
    try:
        exists = subprocess.run([g, 'release', 'view', tag], cwd=P, capture_output=True).returncode == 0
        if exists:
            run([g, 'release', 'upload', tag, a, b, '--clobber'])
        else:
            run([g, 'release', 'create', tag, a, b, '--title', 'Stream Cards Autodrops ' + v,
                 '--notes', 'Firefox: the .xpi file. Chrome, Edge, Brave and Opera: unzip the .zip and use "Load unpacked". '
                            'The source code for this version is attached below as well.'])
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    v = version()
    xpi, zip_out = build(v)
    if '--publish' in sys.argv:
        publish(v, xpi, zip_out)
