import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Database } from '../../src/types/database.types';

const ownerId = '10000000-0000-4000-8000-000000000001';
const adminId = '10000000-0000-4000-8000-000000000002';
const seededListingId = '20000000-0000-4000-8000-000000000001';
const testRunId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const emailA = `rls-a-${testRunId}@example.com`;
const emailB = `rls-b-${testRunId}@example.com`;
const password = 'RlsTest123!';

let clientA: SupabaseClient<Database>;
let clientB: SupabaseClient<Database>;
let clientAdmin: SupabaseClient<Database>;
let userA: User;
let userB: User;
let listingAId: string;
let reportId: string;
let interestId: string;
let inquiryId: string;
let localDatabaseAvailable = false;

function loadLocalSupabaseEnvironment() {
  const envFile = resolve(process.cwd(), '.env.local');
  if (!existsSync(envFile)) {
    return;
  }

  const contents = readFileSync(envFile, 'utf8');
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*(EXPO_PUBLIC_SUPABASE_URL|EXPO_PUBLIC_SUPABASE_ANON_KEY)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]]) {
      continue;
    }
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

function createTestClient(url: string, anonKey: string) {
  return createClient<Database>(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}

async function signIn(
  client: SupabaseClient<Database>,
  email: string,
  userPassword: string,
): Promise<User> {
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: userPassword,
  });
  if (error) {
    throw new Error(`Could not authenticate test account ${email}: ${error.message}`);
  }
  if (!data.user) {
    throw new Error(`Supabase returned no authenticated user for ${email}.`);
  }
  return data.user;
}

async function createTestUser(client: SupabaseClient<Database>, email: string, fullName: string) {
  const { error } = await client.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) {
    throw new Error(`Could not create RLS test account: ${error.message}`);
  }
  return signIn(client, email, password);
}

describe('Supabase local RLS security', () => {
  beforeAll(async () => {
    loadLocalSupabaseEnvironment();
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      throw new Error('Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.local.');
    }
    const hostname = new URL(url).hostname;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      throw new Error('RLS integration tests may only run against a local Supabase instance.');
    }
    localDatabaseAvailable = true;

    clientA = createTestClient(url, anonKey);
    clientB = createTestClient(url, anonKey);
    clientAdmin = createTestClient(url, anonKey);
    userA = await createTestUser(clientA, emailA, 'RLS User A');
    userB = await createTestUser(clientB, emailB, 'RLS User B');
    await signIn(clientAdmin, 'admin@lloa.local', 'LloaAdmin123!');

    const ownerClient = createTestClient(url, anonKey);
    await signIn(ownerClient, 'propietario.alcoy@example.com', 'LloaOwner123!');

    const { error: ownerRoleError } = await clientA.rpc('enable_user_role', {
      target_role: 'owner',
    });
    if (ownerRoleError) {
      throw new Error(`Could not enable the test owner's role: ${ownerRoleError.message}`);
    }

    const { data: listing, error: listingError } = await clientA
      .from('listings')
      .insert({
        owner_id: userA.id,
        title: `RLS test listing ${testRunId}`,
        description: 'Anuncio temporal para probar las políticas de acceso.',
        property_type: 'room',
        price_monthly: 350,
        expenses_included: true,
        city: 'Alcoy',
        zone: 'Centro',
        min_stay_months: 1,
        capacity: 1,
        is_furnished: true,
        status: 'active',
      })
      .select('id')
      .single();
    if (listingError) {
      throw new Error(`Could not create RLS test listing: ${listingError.message}`);
    }
    listingAId = listing.id;

    const { data: inquiry, error: inquiryError } = await clientA.rpc(
      'create_or_append_inquiry',
      {
        target_listing_id: seededListingId,
        target_owner_id: ownerId,
        first_message: 'RLS test: consulta privada entre usuario y propietario.',
      },
    );
    if (inquiryError) {
      throw new Error(`Could not create RLS test inquiry: ${inquiryError.message}`);
    }
    inquiryId = inquiry;

    const { data: report, error: reportError } = await clientA
      .from('reports')
      .insert({
        reporter_id: userA.id,
        target_type: 'listing',
        target_id: listingAId,
        reason: 'Información engañosa',
        details: 'RLS test report.',
      })
      .select('id')
      .single();
    if (reportError) {
      throw new Error(`Could not create RLS test report: ${reportError.message}`);
    }
    reportId = report.id;

    const { data: interest, error: interestError } = await clientA
      .from('sponsorship_interest')
      .insert({
        user_id: userA.id,
        role_type: 'student',
        full_name: 'RLS User A',
        email: emailA,
        city: 'Alcoy',
        consent_accepted: true,
      })
      .select('id')
      .single();
    if (interestError) {
      throw new Error(`Could not create RLS test sponsorship interest: ${interestError.message}`);
    }
    interestId = interest.id;
  });

  afterAll(() => {
    if (!localDatabaseAvailable) {
      return;
    }

    try {
      execSync('pnpm supabase db query --file tests/rls/cleanup.sql', {
        cwd: process.cwd(),
        stdio: 'pipe',
      });
    } catch (error) {
      const stderr =
        error && typeof error === 'object' && 'stderr' in error && error.stderr instanceof Buffer
          ? error.stderr.toString().trim()
          : '';
      const detail = stderr || (error instanceof Error ? error.message : 'unknown error');
      throw new Error(`Could not clean temporary RLS records with the local Supabase CLI: ${detail}`);
    }
  });

  it('prevents a user from granting themselves the admin role', async () => {
    const roleRpc = await clientA.rpc('enable_user_role', { target_role: 'admin' });
    expect(roleRpc.error).toBeTruthy();

    const directInsert = await clientA.from('user_roles').insert({
      user_id: userA.id,
      role: 'admin',
    });
    expect(directInsert.error).toBeTruthy();

    const { data, error } = await clientA
      .from('user_roles')
      .select('role')
      .eq('user_id', userA.id)
      .eq('role', 'admin');
    expect(error).toBeNull();
    expect(data).toHaveLength(0);
  });

  it('prevents another authenticated user from editing or deleting the listing', async () => {
    const update = await clientB
      .from('listings')
      .update({ title: 'Unauthorized title change' })
      .eq('id', listingAId)
      .select('id');
    expect(update.error).toBeNull();
    expect(update.data).toHaveLength(0);

    const deletion = await clientB
      .from('listings')
      .delete()
      .eq('id', listingAId)
      .select('id');
    expect(deletion.error).toBeNull();
    expect(deletion.data).toHaveLength(0);

    const { data: originalListing, error } = await clientA
      .from('listings')
      .select('title')
      .eq('id', listingAId)
      .single();
    expect(error).toBeNull();
    expect(originalListing?.title).toBe(`RLS test listing ${testRunId}`);
  });

  it('hides another conversation and its messages from user B', async () => {
    const inquiry = await clientB.from('inquiries').select('id').eq('id', inquiryId);
    const messages = await clientB
      .from('inquiry_messages')
      .select('id')
      .eq('inquiry_id', inquiryId);

    expect(inquiry.error).toBeNull();
    expect(inquiry.data).toHaveLength(0);
    expect(messages.error).toBeNull();
    expect(messages.data).toHaveLength(0);
  });

  it('hides audit logs, other users reports and sponsorship interest', async () => {
    const auditLogs = await clientB.from('audit_logs').select('id');
    const reports = await clientB.from('reports').select('id').eq('id', reportId);
    const interests = await clientB
      .from('sponsorship_interest')
      .select('id')
      .eq('id', interestId);

    expect(auditLogs.error).toBeNull();
    expect(auditLogs.data).toHaveLength(0);
    expect(reports.error).toBeNull();
    expect(reports.data).toHaveLength(0);
    expect(interests.error).toBeNull();
    expect(interests.data).toHaveLength(0);
  });

  it('rejects admin RPCs for user B', async () => {
    const moderation = await clientB.rpc('admin_moderate_listing', {
      p_listing_id: listingAId,
      p_new_status: 'paused',
      p_reason: 'RLS test: denied moderation.',
    });
    const resolution = await clientB.rpc('admin_resolve_report', {
      p_report_id: reportId,
      p_new_status: 'resolved',
      p_note: 'RLS test: denied resolution.',
    });

    expect(moderation.error).toBeTruthy();
    expect(resolution.error).toBeTruthy();
  });

  it('allows the seeded admin to read metrics and write audited moderation actions', async () => {
    const { data: metrics, error: metricsError } = await clientAdmin.rpc(
      'admin_get_dashboard_metrics',
    );
    expect(metricsError).toBeNull();
    if (!metrics || metrics.length === 0) {
      throw new Error('The admin metrics RPC returned no dashboard row.');
    }
    expect(metrics[0].total_users).toBeGreaterThanOrEqual(4);
    expect(metrics[0].pending_reports).toBeGreaterThanOrEqual(1);
    expect(metrics[0].sponsorship_interests).toBeGreaterThanOrEqual(1);

    const { error: moderationError } = await clientAdmin.rpc('admin_moderate_listing', {
      p_listing_id: listingAId,
      p_new_status: 'paused',
      p_reason: 'RLS test: pause owned test listing.',
    });
    expect(moderationError).toBeNull();

    const { error: resolutionError } = await clientAdmin.rpc('admin_resolve_report', {
      p_report_id: reportId,
      p_new_status: 'resolved',
      p_note: 'RLS test: resolve test report.',
    });
    expect(resolutionError).toBeNull();

    const { data: auditLogs, error: auditError } = await clientAdmin
      .from('audit_logs')
      .select('action, target_id, reason')
      .in('target_id', [listingAId, reportId]);
    expect(auditError).toBeNull();
    expect(auditLogs).toHaveLength(2);
    expect(auditLogs?.map(({ action }) => action)).toEqual(
      expect.arrayContaining(['moderate_listing', 'resolve_report']),
    );
  });
});
