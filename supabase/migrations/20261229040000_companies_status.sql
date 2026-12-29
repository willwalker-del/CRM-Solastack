alter table public.companies add column if not exists status text;

create or replace view public.companies_summary with (security_invoker = on) as
select
    c.id,
    c.created_at,
    c.name,
    c.sector,
    c.size,
    c.linkedin_url,
    c.website,
    c.phone_number,
    c.address,
    c.zipcode,
    c.city,
    c.state_abbr,
    c.sales_id,
    c.context_links,
    c.country,
    c.description,
    c.revenue,
    c.tax_identifier,
    c.logo,
    count(distinct d.id) as nb_deals,
    count(distinct co.id) as nb_contacts,
    c.status,
    -- Position of the status in the configured list, so sorting follows the
    -- pipeline order (cold to live) instead of the alphabet.
    (
        select s.position
        from jsonb_array_elements(
            coalesce(
                (
                    select cfg.config -> 'noteStatuses'
                    from public.configuration cfg
                    where cfg.id = 1
                        and jsonb_typeof(cfg.config -> 'noteStatuses') = 'array'
                ),
                '[{"value":"cold"},{"value":"warm"},{"value":"hot"},{"value":"in-contract"},{"value":"live-school"}]'::jsonb
            )
        ) with ordinality as s(item, position)
        where s.item ->> 'value' = c.status
        limit 1
    ) as status_rank
from public.companies c
    left join public.deals d on c.id = d.company_id
    left join public.contacts co on c.id = co.company_id
group by c.id;

notify pgrst, 'reload schema';
