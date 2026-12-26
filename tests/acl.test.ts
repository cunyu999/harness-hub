/**
 * Windows 任务目录 ACL: 建目录后给当前用户补「完全控制」, 让 dsh 的沙箱授权(setnamedsecurityinfo)能成功。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

import { grantUserFullControl } from '../packages/core/src/util.js';

test('grantUserFullControl 给新建目录补上当前用户可继承的完全控制', { skip: process.platform !== 'win32' }, () => {
  const base = join(process.cwd(), '.local', 'tmp', `acl-test-${process.pid}`);
  const dir = join(base, 'workspace');
  rmSync(base, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  try {
    grantUserFullControl(dir);
    const out = spawnSync('icacls.exe', [dir], { encoding: 'utf8', windowsHide: true });
    const text = `${out.stdout ?? ''}${out.stderr ?? ''}`;
    assert.match(text, new RegExp(`${process.env.USERNAME}:\\(OI\\)\\(CI\\)\\(F\\)`));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
