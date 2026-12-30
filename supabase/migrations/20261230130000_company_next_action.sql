-- Structured next-action fields so school outreach is not buried in description text.
alter table public.companies
    add column if not exists primary_contact_id bigint,
    add column if not exists current_software text,
    add column if not exists next_step text,
    add column if not exists next_step_due_date date;

alter table public.companies
    drop constraint if exists companies_primary_contact_id_fkey;

alter table public.companies
    add constraint companies_primary_contact_id_fkey
    foreign key (primary_contact_id) references public.contacts(id) on delete set null;

create index if not exists companies_next_step_due_date_idx
    on public.companies (next_step_due_date);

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
    ) as status_rank,
    c.primary_contact_id,
    c.current_software,
    c.next_step,
    c.next_step_due_date
from public.companies c
    left join public.deals d on c.id = d.company_id
    left join public.contacts co on c.id = co.company_id
group by c.id;

-- Backfill from the research already stored on each school.
update public.companies set
    primary_contact_id = 2,
    current_software = 'FACTS / Nelnet',
    next_step = 'Email Tabitha Branscome, then call the office'
where id = 1;

update public.companies set
    primary_contact_id = 7,
    current_software = 'Sycamore / Smart Tuition',
    next_step = 'Confirm Denise Monroe is still the decision-maker and check current software'
where id = 2;

update public.companies set
    primary_contact_id = 8,
    current_software = 'FACTS / RenWeb',
    next_step = 'Ask Thad Hardeman for last year''s full FACTS bill'
where id = 3;

update public.companies set
    primary_contact_id = 9,
    current_software = 'Not found',
    next_step = 'Confirm Nicholas Heward, enrollment, and current software'
where id = 4;

update public.companies set
    primary_contact_id = 11,
    current_software = 'Not found',
    next_step = 'Confirm size, location, and current software with Pauline Abello'
where id = 5;

update public.companies set
    primary_contact_id = 14,
    current_software = 'FACTS',
    next_step = 'Contact Cristi Cooper at the school office'
where id = 6;

update public.companies set
    primary_contact_id = 17,
    current_software = null,
    next_step = 'Follow up with Diana Lim on the open founding-school deal'
where id = 7;

update public.companies set
    primary_contact_id = 19,
    current_software = 'Sycamore / FACTS',
    next_step = 'Contact Jonathan Sarr about replacing Sycamore and FACTS'
where id = 8;

update public.companies set
    primary_contact_id = 20,
    current_software = 'ClassReach',
    next_step = 'Follow up with Peter Larson on the All Saints proposal'
where id = 9;

update public.companies set
    primary_contact_id = 22,
    current_software = 'Gradelink',
    next_step = 'Contact Brenda Chittim about re-enrollment in Gradelink'
where id = 10;

update public.companies set
    primary_contact_id = 23,
    current_software = 'FACTS',
    next_step = 'Confirm current enrollment with Sarah McInnis after the campus move'
where id = 11;

update public.companies set
    primary_contact_id = 25,
    current_software = 'FACTS',
    next_step = 'Contact Stephanie Pond about enrollment in FACTS'
where id = 12;

update public.companies set
    primary_contact_id = 27,
    current_software = 'Unknown after merger',
    next_step = 'Ask Kathryn Palmquist-Keck which software they use after the merger'
where id = 13;

update public.companies set
    primary_contact_id = 29,
    current_software = 'FAST',
    next_step = 'Contact Tami Cleveringa about financial aid in FAST'
where id = 14;

update public.companies set
    primary_contact_id = 31,
    current_software = 'FACTS',
    next_step = 'Confirm current enrollment with Shane O''Doherty'
where id = 15;

update public.companies set
    primary_contact_id = 33,
    current_software = 'SolaStack',
    next_step = 'Ask Riker Koempel for All Saints and Trinity introduction'
where id = 16;

update public.companies set
    primary_contact_id = 38,
    current_software = 'ClassReach / BeneFAQ / Formaloo / GivingFuel',
    next_step = 'Ask Jessyca Yang which ClassReach plan they are on before quoting'
where id = 17;

notify pgrst, 'reload schema';
