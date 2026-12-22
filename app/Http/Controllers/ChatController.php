<?php

namespace App\Http\Controllers;

use App\Models\Company;
use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ChatController extends Controller
{
    /**
     * @return \Illuminate\Database\Eloquent\Builder<User>
     */
    private function members(Company $company): \Illuminate\Database\Eloquent\Builder
    {
        return User::whereNotNull('email_verified_at')->where(function ($query) use ($company) {
            $query->where(fn ($q) => $q->where('company_id', $company->id)->whereIn('role', ['company_admin', 'operator']));
            if ($company->chat_support) {
                $query->orWhere('role', 'super_admin');
            }
        });
    }

    private function authorizeChat(Company $company, User $user, int $peer): void
    {
        abort_unless($company->is_active && $this->members($company)->whereKey($user->id)->exists(), 403);
        if ($peer) {
            abort_unless(! $user->isSuperAdmin() && $peer !== $user->id
                && $this->members($company)->whereKey($peer)->where('role', '<>', 'super_admin')->exists(), 403);
        }
    }

    private function thread(Company $company, int $me, int $peer): Builder
    {
        $messages = DB::table('chat_messages')->where('company_id', $company->id);

        return $peer ? $messages->whereIn('sender_id', [$me, $peer])->whereIn('recipient_id', [$me, $peer])
            : $messages->whereNull('recipient_id');
    }

    public function index(Request $request, Company $company): JsonResponse
    {
        $me = $request->user()->id;
        $data = $request->validate(['peer' => 'sometimes|integer|min:0', 'before' => 'sometimes|integer|min:1', 'q' => 'nullable|string|max:100']);
        $peer = (int) ($data['peer'] ?? 0);
        $this->authorizeChat($company, $request->user(), $peer);
        $members = $this->members($company)->get(['id', 'name', 'role']);
        $prefix = "chat:online:{$company->id}:";
        $presence = Cache::many($members->map(fn ($member) => $prefix.$member->id)->all());
        $now = now()->getTimestamp();
        if (($presence[$prefix.$me] ?? 0) <= $now - 10) {
            Cache::put($prefix.$me, $now, 60);
        }
        foreach ($members as $member) {
            if ($member->isSuperAdmin()) {
                $member->name = 'Super Admin';
            }
            $member->setAttribute('online', $member->id === $me || ($presence[$prefix.$member->id] ?? 0) > $now - 60);
        }
        $members = $members->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE)->values();
        $contacts = $request->user()->isSuperAdmin() ? [] : $members->where('role', '<>', 'super_admin')
            ->where('id', '<>', $me)->pluck('id')->values()->all();
        $unread = DB::table('chat_messages as m')
            ->leftJoin('chat_reads as r', function ($join) use ($me) {
                $join->on('r.company_id', '=', 'm.company_id')->where('r.user_id', $me)
                    ->on('r.peer', '=', DB::raw('case when m.recipient_id is null then 0 else m.sender_id end'));
            })
            ->where('m.company_id', $company->id)->where('m.sender_id', '<>', $me)
            ->where(fn ($q) => $q->whereNull('m.recipient_id')->orWhere('m.recipient_id', $me)->whereIn('m.sender_id', $contacts))
            ->whereRaw('m.id > coalesce(r.last_id, 0)')
            ->selectRaw('case when m.recipient_id is null then 0 else m.sender_id end as room, count(*) as total')
            ->groupByRaw('1')->pluck('total', 'room');

        $notices = DB::table('chat_reactions as r')->join('chat_messages as m', 'm.id', '=', 'r.message_id')
            ->where('m.company_id', $company->id)->where('m.sender_id', $me)
            ->where(fn ($q) => $q->whereNull('m.recipient_id')->orWhereIn('m.recipient_id', $contacts))
            ->whereNotNull('r.notice')->whereIn('r.user_id', $members->pluck('id'))
            ->get(['r.notice', 'r.emoji', 'r.user_id', 'm.id as message', DB::raw('coalesce(m.recipient_id, 0) as peer')]);
        $messages = [];
        $readThrough = 0;
        if (isset($data['peer'])) {
            $readers = $peer ? collect([$peer]) : $members->pluck('id')->reject(fn ($id) => $id === $me);
            $receipts = DB::table('chat_reads')->where('company_id', $company->id)
                ->where('peer', $peer ? $me : 0)->whereIn('user_id', $readers)->pluck('last_id');
            if ($readers->isNotEmpty() && $receipts->count() === $readers->count()) {
                $readThrough = (int) $receipts->min();
            }
            $messages = $this->thread($company, $me, $peer)
                ->when(filled($data['q'] ?? null), function ($query) use ($data) {
                    $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($data['q'])).'%';
                    $query->whereRaw("(lower(body) like ? escape '!' or lower(file_name) like ? escape '!')", [$like, $like]);
                })
                ->when(isset($data['before']), fn ($q) => $q->where('id', '<', $data['before']))
                ->orderByDesc('id')->limit(50)->get(['id', 'sender_id', 'body', 'created_at', 'file_name', 'file_type', 'reply_id', 'appointment_id', 'is_system'])->reverse()->values();
            $replies = $this->thread($company, $me, $peer)->whereIn('id', $messages->pluck('reply_id')->filter())
                ->get(['id', 'sender_id', 'body', 'file_name'])->keyBy('id');
            $events = $this->visibleAppointments($request, $company)->whereIn('id', $messages->pluck('appointment_id')->filter())
                ->get()->keyBy('id');
            $reactions = DB::table('chat_reactions')->whereIn('message_id', $messages->pluck('id'))->get()->groupBy('message_id');
            $authors = $messages->concat($replies)->pluck('sender_id')->unique();
            $owners = User::whereIn('id', $authors)->where('role', 'super_admin')->pluck('id');
            foreach ($replies as $reply) {
                $reply->is_admin_author = $owners->contains($reply->sender_id);
            }
            foreach ($messages as $message) {
                $message->is_admin_author = $owners->contains($message->sender_id);
                $message->reply = $replies->get($message->reply_id);
                $message->appointment = $events->get($message->appointment_id);
                $message->shared = $message->appointment_id !== null;
                unset($message->appointment_id);
                $message->reactions = $reactions->get($message->id, collect())->groupBy('emoji')->map(fn ($items, $emoji) => [
                    'emoji' => $emoji, 'count' => $items->count(), 'mine' => $items->contains('user_id', $me),
                ])->values();
            }
        }

        return response()->json([
            'company' => $company->name, 'support' => (bool) $company->chat_support,
            'members' => $members, 'unread' => $unread, 'messages' => $messages,
            'readThrough' => $readThrough,
            'contacts' => $contacts,
            'notices' => $notices,
        ])->header('Cache-Control', 'private, no-store');
    }

    public function send(Request $request, Company $company): Response
    {
        $data = $request->validate([
            'peer' => 'required|integer|min:0', 'body' => 'nullable|required_without_all:file,appointment_id|string|max:2000',
            'reply_id' => 'nullable|integer|min:1', 'appointment_id' => 'nullable|integer|min:1',
            'file' => 'nullable|file|max:5120|mimetypes:image/jpeg,image/png,image/webp,application/pdf',
        ]);
        $peer = (int) $data['peer'];
        $me = $request->user()->id;
        $this->authorizeChat($company, $request->user(), $peer);
        $file = $request->file('file');
        if ($file) {
            $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());
            $valid = $mime === 'application/pdf'
                ? file_get_contents($file->getRealPath(), false, null, 0, 5) === '%PDF-'
                : in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)
                    && ($image = @getimagesize($file->getRealPath())) !== false && $image['mime'] === $mime;
            if (! $valid || $mime !== $file->getMimeType()) {
                throw ValidationException::withMessages(['file' => 'Formato del file non valido.']);
            }
        }
        $path = $file?->store("chat/{$company->id}", 'local');
        abort_if($path === false, 503);
        try {
            DB::transaction(function () use ($company, $request, $data, $peer, $me, $file, $path) {
                $current = Company::lockForUpdate()->findOrFail($company->id);
                $this->authorizeChat($current, $request->user(), $peer);
                if (isset($data['reply_id'])) {
                    abort_unless($this->thread($company, $me, $peer)->where('id', $data['reply_id'])->exists(), 404);
                }
                if (isset($data['appointment_id'])) {
                    abort_unless($this->visibleAppointments($request, $company)->where('id', $data['appointment_id'])->exists(), 404);
                }
                DB::table('chat_messages')->insert([
                    'company_id' => $current->id, 'sender_id' => $me, 'recipient_id' => $peer ?: null,
                    'body' => $data['body'] ?? '', 'created_at' => now()->toIso8601String(),
                    'reply_id' => $data['reply_id'] ?? null, 'appointment_id' => $data['appointment_id'] ?? null,
                    'file_path' => $path, 'file_type' => $file?->getMimeType(),
                    'file_name' => $file ? (Str::limit(Str::slug(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)), 100, '') ?: 'file').'.'.$file->extension() : null,
                ]);
            });
        } catch (\Throwable $e) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }
            throw $e;
        }
        $this->signal($peer ? [$me, $peer] : $this->members($company->refresh())->pluck('id')->all());

        return response()->noContent();
    }

    private function visibleAppointments(Request $request, Company $company): Builder
    {
        return DB::table('appointments')->where('company_id', $company->id)->whereNull('cancelled_at')
            ->when($request->user()->isOperator(), fn ($q) => $q->where('operator_id', $request->user()->id))
            ->select(['id', 'customer', 'day', 'starts']);
    }

    public function appointments(Request $request, Company $company): JsonResponse
    {
        $this->authorizeChat($company, $request->user(), 0);
        $data = $request->validate(['day' => 'required|date_format:Y-m-d']);

        return response()->json($this->visibleAppointments($request, $company)->where('day', $data['day'])
            ->orderBy('starts')->get())->header('Cache-Control', 'private, no-store');
    }

    public function file(Request $request, Company $company, int $message): StreamedResponse
    {
        $peer = (int) $request->validate(['peer' => 'required|integer|min:0'])['peer'];
        $this->authorizeChat($company, $request->user(), $peer);
        $row = $this->thread($company, $request->user()->id, $peer)->where('id', $message)->whereNotNull('file_path')->first();
        abort_unless($row && Storage::disk('local')->exists($row->file_path), 404);

        return Storage::disk('local')->response($row->file_path, $row->file_name, [
            'Content-Type' => $row->file_type, 'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff',
        ], $request->boolean('preview') && str_starts_with($row->file_type, 'image/') ? 'inline' : 'attachment');
    }

    public function react(Request $request, Company $company, int $message): Response
    {
        $data = $request->validate(['peer' => 'required|integer|min:0', 'emoji' => ['present', 'nullable', Rule::in(['👍', '❤️', '😂', '🎉', '😮', '🙏'])]]);
        $peer = (int) $data['peer'];
        $me = $request->user()->id;
        $this->authorizeChat($company, $request->user(), $peer);
        DB::transaction(function () use ($company, $me, $peer, $message, $data) {
            $row = $this->thread($company, $me, $peer)->where('id', $message)->lockForUpdate()->first();
            abort_unless($row !== null, 404);
            $key = ['message_id' => $message, 'user_id' => $me];
            $existing = DB::table('chat_reactions')->where($key);
            if (! $data['emoji']) {
                $existing->delete();
            } elseif ($existing->value('emoji') !== $data['emoji']) {
                DB::table('chat_reactions')->updateOrInsert($key, [
                    'emoji' => $data['emoji'],
                    'notice' => $row->sender_id === $me ? null : (string) Str::uuid(),
                ]);
            }
        });
        $this->signal($peer ? [$me, $peer] : $this->members($company)->pluck('id')->all());

        return response()->noContent();
    }

    public function read(Request $request, Company $company): Response
    {
        $data = $request->validate([
            'peer' => 'required|integer|min:0', 'id' => 'required|integer|min:1',
            'notices' => 'sometimes|array|max:500', 'notices.*' => 'uuid',
        ]);
        $peer = (int) $data['peer'];
        $me = $request->user()->id;
        $this->authorizeChat($company, $request->user(), $peer);
        abort_unless($this->thread($company, $me, $peer)->where('id', $data['id'])->exists(), 404);
        $changed = DB::transaction(function () use ($me, $company, $peer, $data) {
            User::lockForUpdate()->findOrFail($me);
            if (! empty($data['notices'])) {
                $own = $this->thread($company, $me, $peer)->where('sender_id', $me)->where('id', '<=', $data['id']);
                DB::table('chat_reactions')->whereIn('message_id', $own->select('id'))
                    ->whereIn('notice', $data['notices'])->update(['notice' => null]);
            }
            $key = ['user_id' => $me, 'company_id' => $company->id, 'peer' => $peer];
            if (DB::table('chat_reads')->where($key)->value('last_id') < $data['id']) {
                DB::table('chat_reads')->updateOrInsert($key, ['last_id' => $data['id']]);

                return true;
            }

            return false;
        });
        if ($changed) {
            $this->signal($peer ? [$peer] : $this->members($company)->whereKeyNot($me)->pluck('id')->all());
        }

        return response()->noContent();
    }

    public function support(Request $request, Company $company): Response
    {
        $user = $request->user();
        abort_unless($company->is_active && $user->isSuperAdmin(), 403);
        $data = $request->validate(['enabled' => 'required|boolean']);
        $changed = DB::transaction(function () use ($company, $user, $data) {
            $current = Company::lockForUpdate()->findOrFail($company->id);
            abort_unless($current->is_active, 403);
            $enabled = (bool) $data['enabled'];
            if ((bool) $current->chat_support === $enabled) {
                return false;
            }
            $current->chat_support = $enabled;
            $current->save();
            DB::table('chat_messages')->insert([
                'company_id' => $current->id, 'sender_id' => $user->id,
                'is_system' => true,
                'body' => $enabled
                    ? 'Super Admin è entrato nella chat aziendale.'
                    : 'Super Admin è uscito dalla chat aziendale.',
                'created_at' => now()->toIso8601String(),
            ]);

            return true;
        });
        if (! $changed) {
            return response()->noContent();
        }
        if (! $data['enabled']) {
            Cache::forget("chat:online:{$company->id}:{$user->id}");
        }
        $this->signal(User::where('company_id', $company->id)->orWhere('role', 'super_admin')->pluck('id')->all());

        return response()->noContent();
    }

    /**
     * @param  array<int, int|null>  $ids
     */
    private function signal(array $ids): void
    {
        if (config('broadcasting.default') !== 'reverb' || app()->runningUnitTests()) {
            return;
        }
        try {
            // Only signal a refresh. The authenticated endpoint checks membership again.
            foreach (array_chunk($ids, 100) as $chunk) {
                Broadcast::connection()->broadcast(array_map(fn ($id) => "private-chat.$id", $chunk), 'chat.changed', []);
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
