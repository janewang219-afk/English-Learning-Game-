import BattleRoom from '@/components/child/BattleRoom';

export default function BattleRoomPage({ params }: { params: { id: string } }) {
  return <BattleRoom battleId={params.id} />;
}
