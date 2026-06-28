// @ts-nocheck
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { getCurrentAdmin } from '@/lib/admin/current';

export async function POST(request: Request) {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  if (!file) return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
  if (!file.type.startsWith('image/')) return NextResponse.json({ error: 'Please upload an image file.' }, { status: 400 });
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'Image must be smaller than 5MB.' }, { status: 400 });

  const supabase = createServiceClient();
  const ext = file.name.split('.').pop() || 'jpg';
  const path = `admin/${me.id}/${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, buffer, { contentType: file.type, cacheControl: '3600', upsert: true });

  if (uploadError) return NextResponse.json({ error: 'Upload failed: ' + uploadError.message }, { status: 500 });

  const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path);
  const avatarUrl = urlData.publicUrl;

  const { error: updateError } = await supabase
    .from('admin_credentials')
    .update({ avatar_url: avatarUrl })
    .eq('id', me.id);

  if (updateError) return NextResponse.json({ error: 'Saved upload but failed to update profile: ' + updateError.message }, { status: 500 });

  await supabase.from('admin_logs').insert({
    admin_id: me.id,
    admin_username: me.username,
    action: 'update_admin',
    entity_type: 'admin_credentials',
    entity_id: me.id,
    detail: 'Updated profile photo',
  });

  return NextResponse.json({ avatar_url: avatarUrl });
}

export async function DELETE() {
  const me = await getCurrentAdmin();
  if (!me) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const supabase = createServiceClient();
  const { error } = await supabase.from('admin_credentials').update({ avatar_url: null }).eq('id', me.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
