const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

// Compile the pure TypeScript helper in memory; no Chrome APIs are touched.
function load(file) {
  const filename = path.resolve(__dirname, '..', file)
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023 },
  }).outputText
  const module = { exports: {} }
  const localRequire = (name) =>
    load(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(filename), name + '.ts')))
  new Function('require', 'module', 'exports', output)(localRequire, module, module.exports)
  return module.exports
}

const {
  buildBookmarkGroups,
  dedupeBookmarkUrls,
  normalizeBookmarkUrl,
  bookmarkDisplayTitle,
} = load('src/shared/bookmarks.ts')

const link = (id, title, url) => ({ id, title, url })
const folder = (id, title, children = []) => ({ id, title, children })

test('groups bookmarks by folder and preserves browser tree order', () => {
  const tree = [
    {
      id: '0',
      title: '',
      children: [
        folder('1', 'Bookmarks Bar', [
          folder('10', 'Work', [
            link('100', 'Docs', 'https://example.com/docs'),
            link('101', 'Mail', 'https://mail.example.com'),
          ]),
          folder('11', 'Empty folder', []),
          link('12', 'Search', 'https://www.google.com/search?q=tempo'),
        ]),
        folder('2', 'Other Bookmarks', [
          folder('20', 'Reading', [link('200', 'Article', 'https://example.org/article')]),
        ]),
        folder('3', 'Mobile Bookmarks', []),
      ],
    },
  ]
  const groups = buildBookmarkGroups(tree)
  assert.deepEqual(
    groups.map((g) => [g.title, g.path, g.items.map((i) => i.id)]),
    [
      ['Bookmarks Bar', 'Bookmarks Bar', ['12']],
      ['Work', 'Bookmarks Bar / Work', ['100', '101']],
      ['Reading', 'Other Bookmarks / Reading', ['200']],
    ],
  )
  assert.deepEqual(groups[0].openAllUrls, ['https://www.google.com/search?q=tempo'])
  assert.equal(groups.some((g) => g.title === 'Empty folder'), false)
  assert.equal(groups.some((g) => g.title === 'Mobile Bookmarks'), false)
})

test('nested folders flatten into sub-groups carrying the parent path', () => {
  const tree = [
    {
      id: '0',
      children: [
        folder('1', 'Bookmarks Bar', [
          folder('10', 'Work', [
            link('100', 'Home', 'https://work.example.com'),
            folder('11', 'Docs', [
              link('110', 'Spec', 'https://docs.example.com/spec'),
              folder('111', 'Empty', []),
            ]),
            folder('12', 'Design', [link('120', 'Figma', 'https://figma.example.com')]),
          ]),
          folder('20', 'Solo', [
            folder('21', 'Deep', [
              folder('22', 'Deeper', [link('220', 'Link', 'https://deep.example.com')]),
            ]),
          ]),
        ]),
      ],
    },
  ]
  const groups = buildBookmarkGroups(tree)
  assert.deepEqual(
    groups.map((g) => [g.title, g.path, g.id]),
    [
      ['Work', 'Bookmarks Bar / Work', '10'],
      ['Work / Docs', 'Bookmarks Bar / Work / Docs', '11'],
      ['Work / Design', 'Bookmarks Bar / Work / Design', '12'],
      ['Solo / Deep / Deeper', 'Bookmarks Bar / Solo / Deep / Deeper', '22'],
    ],
  )
  assert.deepEqual(groups[1].items, [
    { id: '110', title: 'Spec', url: 'https://docs.example.com/spec' },
  ])
})

test('filters invalid bookmark links and falls back to host name for blank titles', () => {
  const tree = [
    {
      id: '0',
      children: [
        folder('1', 'Bookmarks Bar', [
          link('a', 'Bad JS', 'javascript:alert(1)'),
          link('b', 'Data', 'data:text/html,hi'),
          link('c', 'FTP', 'ftp://example.com/file'),
          link('d', 'Blank title', '   HTTPS://WWW.Example.com/Path  '),
          link('e', '', 'https://example.org/no-title'),
          link('f', 'No URL', ''),
          folder('2', 'Only invalid', [link('g', 'JS', 'javascript:void(0)')]),
        ]),
      ],
    },
  ]
  const groups = buildBookmarkGroups(tree)
  assert.equal(groups.length, 1)
  assert.deepEqual(groups[0].items, [
    { id: 'd', title: 'Blank title', url: 'https://www.example.com/Path' },
    { id: 'e', title: 'example.org', url: 'https://example.org/no-title' },
  ])
  assert.equal(normalizeBookmarkUrl('not a url'), null)
  assert.equal(normalizeBookmarkUrl('https://example.com'), 'https://example.com/')
  assert.equal(bookmarkDisplayTitle('  ', 'https://www.example.com/a'), 'example.com')
  assert.equal(bookmarkDisplayTitle(' Saved ', 'https://example.com/a'), 'Saved')
})

test('open-all URLs dedupe canonical duplicate links while listing every bookmark', () => {
  const tree = [
    {
      id: '0',
      children: [
        folder('1', 'Bookmarks Bar', [
          folder('10', 'Mixed', [
            link('a', 'One', 'https://example.com'),
            link('b', 'Two', 'https://example.com/'),
            link('c', 'Three', 'HTTPS://EXAMPLE.com/path'),
            link('d', 'Four', 'https://example.com/path'),
            link('e', 'Five', 'https://other.example.com/x'),
            link('f', 'Six', 'https://other.example.com/x'),
            link('g', 'Invalid', 'javascript:void(0)'),
          ]),
        ]),
      ],
    },
  ]
  const groups = buildBookmarkGroups(tree)
  assert.equal(groups.length, 1)
  assert.equal(groups[0].items.length, 6)
  assert.deepEqual(groups[0].openAllUrls, [
    'https://example.com/',
    'https://example.com/path',
    'https://other.example.com/x',
  ])
  assert.deepEqual(
    dedupeBookmarkUrls([
      'https://example.com',
      'bad',
      'https://example.com/',
      'https://example.com',
      'https://b.example.com',
    ]),
    ['https://example.com/', 'https://b.example.com/'],
  )
})

test('empty or malformed trees return no groups and inputs are not mutated', () => {
  assert.deepEqual(buildBookmarkGroups([]), [])
  assert.deepEqual(buildBookmarkGroups([{ id: '0', children: [] }]), [])
  assert.deepEqual(buildBookmarkGroups([{ id: '0' }]), [])
  assert.deepEqual(
    buildBookmarkGroups([
      { id: '0', children: [{ id: '1', title: 'Bookmarks Bar', children: [{}] }] },
    ]),
    [],
  )
  const tree = [
    {
      id: '0',
      children: [
        folder('1', 'Bookmarks Bar', [folder('10', 'Work', [link('a', 'A', 'https://a.example.com')])]),
      ],
    },
  ]
  const before = JSON.stringify(tree)
  buildBookmarkGroups(tree)
  assert.equal(JSON.stringify(tree), before)
})

test('production manifest adds read-only bookmarks permission at version 0.8.0', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'package.json'), 'utf8'))
  assert.equal(pkg.version, '0.8.0')
  const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'dist', 'manifest.json'), 'utf8'))
  assert.equal(manifest.version, pkg.version)
  assert.equal(manifest.manifest_version, 3)
  assert.deepEqual(manifest.permissions, ['storage', 'tabs', 'bookmarks'])
  assert.equal(manifest.chrome_url_overrides.newtab, 'index.html')
  assert.equal(manifest.host_permissions, undefined)
})
