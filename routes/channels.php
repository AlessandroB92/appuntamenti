<?php

use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('chat.{id}', fn (User $user, int $id) => $user->hasVerifiedEmail() && $user->id === $id);
