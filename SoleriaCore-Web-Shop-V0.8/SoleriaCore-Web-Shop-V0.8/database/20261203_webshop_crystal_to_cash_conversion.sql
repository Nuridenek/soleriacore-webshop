alter table public.webshop_wallet_operations
  drop constraint if exists webshop_wallet_operations_operation_type_check;
alter table public.webshop_wallet_operations
  add constraint webshop_wallet_operations_operation_type_check
  check (operation_type = any (array[
    'GAME_DEPOSIT'::text,
    'GAME_WITHDRAWAL'::text,
    'CRYSTAL_CONVERSION'::text,
    'CRYSTAL_REDEMPTION'::text
  ]));

alter table public.webshop_wallet_ledger
  drop constraint if exists webshop_wallet_ledger_event_type_check;
alter table public.webshop_wallet_ledger
  add constraint webshop_wallet_ledger_event_type_check
  check (event_type = any (array[
    'GAME_DEPOSIT_CREDITED'::text,
    'GAME_WITHDRAWAL_RESERVED'::text,
    'GAME_WITHDRAWAL_PAID'::text,
    'GAME_WITHDRAWAL_RELEASED'::text,
    'CRYSTAL_CONVERSION'::text,
    'CRYSTAL_REDEMPTION'::text
  ]));

create or replace function public.webshop_convert_crystals_to_cash(
  p_user_id uuid, p_crystals bigint, p_request_id uuid
) returns jsonb
language plpgsql security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_wallet public.webshop_wallets%rowtype;
  v_operation public.webshop_wallet_operations%rowtype;
  v_cash bigint;
begin
  if p_user_id is null or p_crystals is null or p_crystals < 1
     or p_crystals > 1000000 or p_request_id is null then
    return jsonb_build_object('status','INVALID_INPUT');
  end if;
  v_cash := p_crystals * 1000000;

  select * into v_wallet from public.webshop_wallets
  where user_id = p_user_id for update;
  if not found then return jsonb_build_object('status','WALLET_NOT_LINKED'); end if;

  select * into v_operation from public.webshop_wallet_operations
  where request_id = p_request_id for update;
  if found then
    if v_operation.operation_type <> 'CRYSTAL_REDEMPTION'
       or v_operation.user_id <> p_user_id or v_operation.amount <> v_cash then
      return jsonb_build_object('status','IDEMPOTENCY_CONFLICT');
    end if;
    return jsonb_build_object('status',v_operation.status,'operation_id',v_operation.id,
      'cash_added',v_operation.amount,'crystals_spent',p_crystals,'duplicate',true);
  end if;

  if v_wallet.crystal_balance < p_crystals then
    return jsonb_build_object('status','INSUFFICIENT_CRYSTALS');
  end if;

  update public.webshop_wallets
  set crystal_balance = crystal_balance - p_crystals,
      available_cash = available_cash + v_cash, updated_at = now()
  where user_id = p_user_id;

  insert into public.webshop_wallet_operations(
    request_id,user_id,player_uuid,operation_type,amount,status,completed_at
  ) values (p_request_id,p_user_id,v_wallet.player_uuid,'CRYSTAL_REDEMPTION',v_cash,'COMPLETED',now())
  returning * into v_operation;

  insert into public.webshop_wallet_ledger(
    operation_id,user_id,player_uuid,event_type,cash_delta,crystal_delta
  ) values (v_operation.id,p_user_id,v_wallet.player_uuid,'CRYSTAL_REDEMPTION',v_cash,-p_crystals);

  return jsonb_build_object('status','COMPLETED','operation_id',v_operation.id,
    'cash_added',v_cash,'crystals_spent',p_crystals,'duplicate',false);
end;
$function$;

revoke all on function public.webshop_convert_crystals_to_cash(uuid, bigint, uuid) from public, anon, authenticated;
grant execute on function public.webshop_convert_crystals_to_cash(uuid, bigint, uuid) to service_role;
