import { Link, usePage } from '@inertiajs/react';
import {
    Building2,
    CalendarDays,
    Clock3,
    LayoutGrid,
    UsersRound,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { auth } = usePage().props;
    const root = '/admin/companies/' + auth.user?.company_id;
    const mainNavItems: NavItem[] =
        auth.user?.role === 'company_admin' && auth.user.company_id
            ? [
                  {
                      title: 'Calendario',
                      href: root + '/calendar',
                      icon: CalendarDays,
                  },
                  {
                      title: 'Orari e disponibilità',
                      href: root + '/hours',
                      icon: Clock3,
                  },
              ]
            : [
                  {
                      title:
                          auth.user?.role === 'operator'
                              ? 'La mia giornata'
                              : 'Dashboard',
                      href: dashboard(),
                      icon: LayoutGrid,
                  },
                  ...(auth.user?.role === 'operator'
                      ? [
                            {
                                title: 'Il mio calendario',
                                href: root + '/calendar',
                                icon: CalendarDays,
                            },
                        ]
                      : []),
                  ...(auth.user?.role === 'operator'
                      ? [
                            {
                                title: 'Le mie assenze',
                                href: root + '/hours',
                                icon: Clock3,
                            },
                        ]
                      : []),
                  ...(auth.user?.role === 'super_admin'
                      ? [
                            {
                                title: 'Aziende',
                                href: '/admin/companies',
                                icon: Building2,
                            },
                            {
                                title: 'Utenti',
                                href: '/admin/users',
                                icon: UsersRound,
                            },
                        ]
                      : []),
              ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
