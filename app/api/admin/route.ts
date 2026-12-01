import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-server';

export const runtime = 'nodejs';
const tables = ['xvault_videos','xvault_task_channels','xvault_users','xvault_deliveries','xvault_user_tasks','xvault_settings','xvault_video_task_channels'];

export async function GET(request: Request) {
  try {
    const { db } = await requireAdmin(request);
    const { searchParams } = new URL(request.url);
    const section = searchParams.get('section') || 'overview';
    if (section === 'overview') {
      const results = await Promise.all([
        db.from('xvault_videos').select('*', {count:'exact',head:true}),
        db.from('xvault_videos').select('*', {count:'exact',head:true}).eq('is_active',true),
        db.from('xvault_task_channels').select('*', {count:'exact',head:true}).eq('is_active',true),
        db.from('xvault_users').select('*', {count:'exact',head:true}),
        db.from('xvault_deliveries').select('*', {count:'exact',head:true})
      ]);
      const error = results.find(x => x.error)?.error;
      if (error) throw error;
      return NextResponse.json({videos:results[0].count||0,activeVideos:results[1].count||0,activeChannels:results[2].count||0,users:results[3].count||0,deliveries:results[4].count||0,tables});
    }
    if (section === 'videos') {
      const {data,error}=await db.from('xvault_videos').select('*').order('created_at',{ascending:false}); if(error) throw error;
      const {data:maps,error:mapError}=await db.from('xvault_video_task_channels').select('video_code,task_channel_id'); if(mapError) throw mapError;
      return NextResponse.json({items:data||[], mappings:maps||[]});
    }
    if (section === 'channels') {
      const [channels,videos,maps]=await Promise.all([
        db.from('xvault_task_channels').select('*').order('created_at',{ascending:false}),
        db.from('xvault_videos').select('video_code,caption,is_active').order('created_at',{ascending:false}),
        db.from('xvault_video_task_channels').select('video_code,task_channel_id')
      ]);
      if(channels.error) throw channels.error; if(videos.error) throw videos.error; if(maps.error) throw maps.error;
      return NextResponse.json({items:channels.data||[],videos:videos.data||[],mappings:maps.data||[]});
    }
    if (section === 'users') { const {data,error}=await db.from('xvault_users').select('*').order('last_seen_at',{ascending:false}).limit(500); if(error) throw error; return NextResponse.json({items:data||[]}); }
    if (section === 'deliveries') { const {data,error}=await db.from('xvault_deliveries').select('*').order('delivered_at',{ascending:false}).limit(500); if(error) throw error; return NextResponse.json({items:data||[]}); }
    if (section === 'settings') { const {data,error}=await db.from('xvault_settings').select('*').eq('id',true).maybeSingle(); if(error) throw error; return NextResponse.json({settings:data}); }
    return NextResponse.json({error:'Unknown section.'},{status:400});
  } catch (e) { return NextResponse.json({error:e instanceof Error?e.message:'Request failed.'},{status:401}); }
}

export async function POST(request: Request) {
  try {
    const { db } = await requireAdmin(request);
    const body = await request.json();
    const action = String(body.action||'');
    let result: any = null;
    if (action === 'saveVideo') {
      const row = {video_code:String(body.video_code||'').trim(),storage_channel_message_id:Number(body.storage_channel_message_id),caption:body.caption||null,thumbnail_file_id:body.thumbnail_file_id||null,is_active:body.is_active!==false};
      if (!row.video_code || !Number.isInteger(row.storage_channel_message_id) || row.storage_channel_message_id<1) throw new Error('Video code and a valid storage message ID are required.');
      const q = body.id ? db.from('xvault_videos').update(row).eq('id',body.id).select().single() : db.from('xvault_videos').insert(row).select().single();
      const r=await q; if(r.error) throw r.error; result=r.data;
    } else if (action === 'videoActive') {
      const r=await db.from('xvault_videos').update({is_active:!!body.is_active}).eq('id',body.id).select().single(); if(r.error) throw r.error; result=r.data;
    } else if (action === 'saveChannel') {
      const row={channel_id:String(body.channel_id||'').trim(),channel_name:body.channel_name||null,invite_url:body.invite_url||null,is_active:body.is_active!==false};
      if(!row.channel_id) throw new Error('Channel ID or @username is required.');
      const channelId=typeof body.id==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.id) ? body.id : null;
      const r=channelId?await db.from('xvault_task_channels').update(row).eq('id',channelId).select().single():await db.from('xvault_task_channels').insert(row).select().single(); if(r.error) throw r.error; result=r.data;
    } else if (action === 'channelActive') {
      const r=await db.from('xvault_task_channels').update({is_active:!!body.is_active}).eq('id',body.id).select().single(); if(r.error) throw r.error; result=r.data;
    } else if (action === 'mapChannel') {
      const r=body.enabled?await db.from('xvault_video_task_channels').upsert({video_code:body.video_code,task_channel_id:body.task_channel_id},{onConflict:'video_code,task_channel_id'}).select():await db.from('xvault_video_task_channels').delete().eq('video_code',body.video_code).eq('task_channel_id',body.task_channel_id).select(); if(r.error) throw r.error; result=r.data;
    } else if (action === 'blockUser') {
      const r=await db.from('xvault_users').update({is_blocked:!!body.is_blocked}).eq('telegram_user_id',body.telegram_user_id).select().single(); if(r.error) throw r.error; result=r.data;
    } else if (action === 'saveSettings') {
      const seconds=Number(body.video_expiry_seconds); if(!Number.isInteger(seconds)||seconds<5||seconds>3600) throw new Error('Expiry must be between 5 and 3600 seconds.');
      const r=await db.from('xvault_settings').upsert({id:true,video_expiry_seconds:seconds,allow_repeat_delivery:!!body.allow_repeat_delivery,updated_at:new Date().toISOString()},{onConflict:'id'}).select().single(); if(r.error) throw r.error; result=r.data;
    } else { throw new Error('Unsupported action.'); }
    return NextResponse.json({ok:true,result});
  } catch (e) { return NextResponse.json({error:e instanceof Error?e.message:'Request failed.'},{status:400}); }
}
