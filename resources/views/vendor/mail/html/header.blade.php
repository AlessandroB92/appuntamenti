@props(['url'])
<tr>
<td class="header">
<a href="{{ $url }}" style="display:inline-block">
<img src="{{ asset('logo.png') }}" width="56" height="56" alt="" style="display:block;margin:0 auto 8px">
{!! $slot !!}
</a>
</td>
</tr>
