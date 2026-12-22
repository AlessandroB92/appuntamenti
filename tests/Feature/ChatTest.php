<?php

namespace Tests\Feature;

use App\Models\Company;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ChatTest extends TestCase
{
    use RefreshDatabase;

    public function test_reused_message_id_does_not_inherit_a_receipt(): void
    {
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        [$a, $b] = User::factory()->count(2)->create(['company_id' => $company->id, 'role' => 'operator']);
        $base = '/chat/'.$company->id;
        $this->actingAs($a)->postJson($base.'/messages', ['peer' => $b->id, 'body' => 'Prima'])->assertNoContent();
        $table = DB::table('chat_messages');
        $row = $table->sole();
        $this->actingAs($b)->postJson($base.'/read', ['peer' => $a->id, 'id' => $row->id])->assertNoContent();
        $this->assertDatabaseCount('chat_reads', 1);
        $table->where('id', $row->id)->delete();
        $this->assertDatabaseCount('chat_reads', 0);
        $row->body = 'Nuovo';
        $table->insert((array) $row);
        $this->getJson($base)->assertJsonPath('unread.'.$a->id, 1);
        $this->actingAs($a)->getJson($base.'?peer='.$b->id)->assertJsonPath('readThrough', 0);
    }

    public function test_reaction_notifications_belong_to_the_author_and_survive_stale_reads(): void
    {
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $base = '/chat/'.$company->id;
        [$a, $b, $c] = User::factory()->count(3)->create(['company_id' => $company->id, 'role' => 'operator']);
        foreach ([0, $b->id] as $room) {
            $peer = $room ? $a->id : 0;
            $this->actingAs($a)->postJson($base.'/messages', ['peer' => $room, 'body' => 'Ciao'])->assertNoContent();
            $id = $this->getJson($base.'?peer='.$room)->json('messages.0.id');
            $url = $base.'/reactions/'.$id;
            $this->putJson($url, ['peer' => $room, 'emoji' => '👍'])->assertNoContent();
            $this->getJson($base)->assertJsonCount(0, 'notices');
            $this->actingAs($b)->putJson($url, ['peer' => $peer, 'emoji' => '👍'])->assertNoContent();
            $this->getJson($base)->assertJsonCount(0, 'notices');
            $this->actingAs($c)->getJson($base)->assertJsonCount(0, 'notices');
            $notice = $this->actingAs($a)->getJson($base)->assertJsonPath('notices.0.peer', $room)
                ->assertJsonPath('notices.0.user_id', $b->id)->json('notices.0.notice');
            $this->actingAs($b)->putJson($url, ['peer' => $peer, 'emoji' => '🎉'])->assertNoContent();
            $read = ['peer' => $room, 'id' => $id];
            $this->actingAs($a)->postJson($base.'/read', $read + ['notices' => [$notice]])->assertNoContent();
            $new = $this->getJson($base)->assertJsonPath('notices.0.emoji', '🎉')->json('notices.0.notice');
            $this->postJson($base.'/read', $read + ['notices' => [$new]])->assertNoContent();
            $this->getJson($base)->assertJsonCount(0, 'notices');
            $this->actingAs($b)->putJson($url, ['peer' => $peer, 'emoji' => null])->assertNoContent();
            $this->actingAs($a)->getJson($base)->assertJsonCount(0, 'notices');
        }
    }

    public function test_private_uploads_search_replies_and_reactions_are_scoped(): void
    {
        Storage::fake('local');
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $base = '/chat/'.$company->id;
        [$a, $b, $c] = User::factory()->count(3)->create(['company_id' => $company->id, 'role' => 'operator']);
        $this->actingAs($a)->postJson($base.'/messages', ['peer' => $b->id,
            'file' => UploadedFile::fake()->createWithContent('Listino.pdf', "%PDF-1.4\n%%EOF")])->assertNoContent();
        $url = $base.'?peer='.$a->id;
        $id = $this->actingAs($b)->getJson($url.'&q=LISTINO')->assertJsonCount(1, 'messages')
            ->assertJsonMissingPath('messages.0.file_path')->json('messages.0.id');
        $this->get($base.'/files/'.$id.'?peer='.$a->id)->assertDownload('listino.pdf');
        $this->putJson($base.'/reactions/'.$id, ['peer' => $a->id, 'emoji' => '👍'])->assertNoContent();
        $this->postJson($base.'/messages', ['peer' => $a->id, 'body' => 'Grazie', 'reply_id' => $id])->assertNoContent();
        $this->getJson($url)->assertJsonPath('messages.0.reactions.0.mine', true)->assertJsonPath('messages.1.reply.file_name', 'listino.pdf');
        $this->putJson($base.'/reactions/'.$id, ['peer' => $a->id, 'emoji' => null])->assertNoContent();
        $this->getJson($url)->assertJsonCount(0, 'messages.0.reactions');
        $this->actingAs($c)->getJson($url.'&q=listino')->assertJsonCount(0, 'messages');
        $this->getJson($base.'/files/'.$id.'?peer='.$a->id)->assertNotFound();
        $this->putJson($base.'/reactions/'.$id, ['peer' => $a->id, 'emoji' => '👍'])->assertNotFound();
        $this->postJson($base.'/messages', ['peer' => 0, 'body' => 'Test', 'reply_id' => $id])->assertNotFound();
        $this->postJson($base.'/messages', ['peer' => 0,
            'file' => UploadedFile::fake()->createWithContent('file.jpg', '<html>test</html>')])->assertUnprocessable();
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
        $this->postJson($base.'/messages', ['peer' => 0,
            'file' => UploadedFile::fake()->createWithContent('foto.png', $png)])->assertNoContent();
        $photo = $this->getJson($base.'?peer=0')->json('messages.0.id');
        $this->get($base.'/files/'.$photo.'?peer=0&preview=1')->assertOk()->assertHeader('Content-Type', 'image/png');
    }

    public function test_receipts_are_scoped_to_the_open_thread_and_last_seen_message(): void
    {
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $base = '/chat/'.$company->id;
        [$a, $b, $c] = User::factory()->count(3)->create(['company_id' => $company->id, 'role' => 'operator']);
        $this->actingAs($a)->postJson($base.'/messages', ['peer' => 0, 'body' => 'Team'])->assertNoContent();
        $this->postJson($base.'/messages', ['peer' => $b->id, 'body' => 'Ciao'])->assertNoContent();
        $group = $this->getJson($base.'?peer=0')->json('messages.0.id');
        $private = $base.'?peer='.$b->id;
        $first = $this->getJson($private)->json('messages.0.id');
        $this->actingAs($b)->postJson($base.'/read', ['peer' => 0, 'id' => $group])->assertNoContent();
        $this->actingAs($a)->getJson($private)->assertJsonPath('readThrough', 0);
        $this->getJson($base.'?peer=0')->assertJsonPath('readThrough', 0);
        $this->actingAs($c)->postJson($base.'/read', ['peer' => 0, 'id' => $group])->assertNoContent();
        $this->actingAs($b)->postJson($base.'/read', ['peer' => $a->id, 'id' => $first])->assertNoContent();
        $this->actingAs($a)->getJson($base.'?peer=0')->assertJsonPath('readThrough', $group);
        $this->postJson($base.'/messages', ['peer' => $b->id, 'body' => 'Ancora'])->assertNoContent();
        $this->getJson($private)->assertJsonCount(2, 'messages')->assertJsonPath('readThrough', $first);
    }

    public function test_private_socket_only_authorizes_the_current_user(): void
    {
        config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'test',
            'broadcasting.connections.reverb.secret' => 'test', 'broadcasting.connections.reverb.app_id' => 'test']);
        // The application registered channels on the default test broadcaster before switching to Reverb.
        require base_path('routes/channels.php');

        $user = User::factory()->create();
        $this->actingAs($user)->postJson('/broadcasting/auth', [
            'channel_name' => 'private-chat.'.$user->id, 'socket_id' => '111.222',
        ])->assertOk()->assertJsonStructure(['auth']);
        $this->postJson('/broadcasting/auth', [
            'channel_name' => 'private-chat.'.($user->id + 1), 'socket_id' => '111.222',
        ])->assertForbidden();
    }

    public function test_private_group_unread_and_company_boundaries(): void
    {
        $company = Company::create(['name' => 'Uno', 'slug' => 'uno']);
        $other = Company::create(['name' => 'Due', 'slug' => 'due']);
        $base = '/chat/'.$company->id;
        [$a, $b, $c] = User::factory()->count(3)->create(['company_id' => $company->id, 'role' => 'operator']);
        $outside = User::factory()->create(['company_id' => $other->id, 'role' => 'operator']);
        $this->actingAs($outside)->getJson($base)->assertForbidden();
        $this->actingAs($a)->postJson($base.'/messages', ['peer' => $outside->id, 'body' => 'No'])->assertForbidden();
        $this->postJson($base.'/messages', ['peer' => 0, 'body' => '  '])->assertUnprocessable();
        $this->postJson($base.'/messages', ['peer' => 0, 'body' => 'Team'])->assertNoContent();
        $this->postJson($base.'/messages', ['peer' => $b->id, 'body' => 'Privato'])->assertNoContent();
        $this->actingAs($c)->getJson($base.'?peer='.$a->id)->assertJsonCount(0, 'messages')->assertJsonPath('unread.0', 1);
        $this->getJson($base.'?peer=0')->assertJsonCount(1, 'messages')->assertJsonPath('messages.0.body', 'Team');
        $id = $this->actingAs($b)->getJson($base.'?peer='.$a->id)->assertJsonPath('unread.'.$a->id, 1)
            ->assertJsonPath('messages.0.body', 'Privato')->json('messages.0.id');
        $this->postJson($base.'/read', ['peer' => 0, 'id' => $id])->assertNotFound();
        $this->postJson($base.'/read', ['peer' => $a->id, 'id' => $id])->assertNoContent();
        $this->getJson($base)->assertJsonMissingPath('unread.'.$a->id)->assertJsonPath('unread.0', 1);
        $this->actingAs($a)->getJson($base)->assertJsonCount(0, 'unread');
        $this->actingAs($c)->postJson($base.'/read', ['peer' => $a->id, 'id' => $id])->assertNotFound();
    }

    public function test_presence_expires_and_is_renewed_by_active_members(): void
    {
        $company = Company::create(['name' => 'Studio', 'slug' => 'studio']);
        $url = '/chat/'.$company->id;
        $anna = User::factory()->create(['name' => 'Anna', 'company_id' => $company->id, 'role' => 'operator']);
        $luca = User::factory()->create(['name' => 'Luca', 'company_id' => $company->id, 'role' => 'company_admin']);
        $this->actingAs($anna)->getJson($url)->assertJsonPath('members.1.online', false);
        $this->actingAs($luca)->getJson($url)->assertJsonPath('members.0.online', true);
        $this->travel(61)->seconds();
        $this->getJson($url)->assertJsonPath('members.0.online', false);
        $this->actingAs($anna)->getJson($url)->assertJsonPath('members.1.online', true);
    }

    public function test_super_admin_can_join_leave_and_rejoin_without_access_to_private_threads(): void
    {
        $this->withoutVite();
        $company = Company::create(['name' => 'Uno', 'slug' => 'uno']);
        $other = Company::create(['name' => 'Due', 'slug' => 'due']);
        $page = '/admin/companies/'.$company->id;
        $base = '/chat/'.$company->id;
        $admin = User::factory()->create(['company_id' => $company->id, 'role' => 'company_admin']);
        $operator = User::factory()->create(['company_id' => $company->id, 'role' => 'operator']);
        $owner = User::factory()->create(['role' => 'super_admin']);
        $this->actingAs($owner)->getJson($base)->assertForbidden();
        $this->get($page)->assertOk()->assertInertia(fn ($p) => $p->where('chatCompany', $company->id)->where('chatJoined', false));
        $this->actingAs($operator)->putJson($base.'/support', ['enabled' => true])->assertForbidden();
        $this->postJson($base.'/messages', ['peer' => $admin->id, 'body' => 'Privato'])->assertNoContent();
        $this->actingAs($admin)->putJson($base.'/support', ['enabled' => true])->assertForbidden();
        $this->actingAs($owner)->putJson($base.'/support', ['enabled' => true])->assertNoContent();
        $this->putJson($base.'/support', ['enabled' => true])->assertNoContent();
        $this->actingAs($operator)->getJson($base.'?peer=0')->assertJsonCount(1, 'messages')
            ->assertJsonPath('messages.0.body', 'Super Admin è entrato nella chat aziendale.')
            ->assertJsonFragment(['name' => 'Super Admin'])->assertDontSee($owner->name);
        $this->actingAs($owner);
        $this->get($page)->assertOk()->assertInertia(fn ($p) => $p->where('chatJoined', true));
        $this->getJson('/chat/'.$other->id)->assertForbidden();
        $this->getJson($base)->assertJsonCount(0, 'contacts');
        $this->getJson($base.'?peer='.$operator->id)->assertForbidden();
        $this->postJson($base.'/messages', ['peer' => $operator->id, 'body' => 'No'])->assertForbidden();
        $this->actingAs($operator)->getJson($base)->assertJsonPath('contacts', [$admin->id]);
        $this->getJson($base.'?peer='.$owner->id)->assertForbidden();
        $this->postJson($base.'/messages', ['peer' => $owner->id, 'body' => 'No'])->assertForbidden();
        $this->actingAs($owner);
        $this->postJson($base.'/messages', ['peer' => 0, 'body' => 'Salve'])->assertNoContent();
        $this->actingAs($admin)->putJson($base.'/support', ['enabled' => false])->assertForbidden();
        $this->actingAs($owner)->putJson($base.'/support', ['enabled' => false])->assertNoContent();
        $this->putJson($base.'/support', ['enabled' => false])->assertNoContent();
        $this->actingAs($operator)->getJson($base.'?peer=0')->assertJsonCount(3, 'messages')
            ->assertJsonPath('messages.2.body', 'Super Admin è uscito dalla chat aziendale.')
            ->assertDontSee($owner->name);
        $this->actingAs($owner)->getJson($base.'?peer=0')->assertForbidden();
        $this->postJson($base.'/messages', ['peer' => 0, 'body' => 'No'])->assertForbidden();
        $this->putJson($base.'/support', ['enabled' => true])->assertNoContent();
        $this->getJson($base.'?peer=0')->assertJsonCount(4, 'messages')
            ->assertJsonPath('messages.1.body', 'Salve')->assertJsonPath('messages.1.is_admin_author', true)
            ->assertJsonPath('messages.3.body', 'Super Admin è entrato nella chat aziendale.');
    }
}
