import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid activity input'), { status: 400 });
  }

  const { userId, teamId, type, minutes } = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };

  if (
    typeof userId !== 'string'
    || typeof teamId !== 'string'
    || typeof type !== 'string'
    || type.trim().length === 0
    || typeof minutes !== 'number'
    || !Number.isFinite(minutes)
    || minutes <= 0
  ) {
    throw Object.assign(new Error('Invalid activity input'), { status: 400 });
  }

  if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(teamId)) {
    throw Object.assign(new Error('Invalid activity reference'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user || !team) {
    throw Object.assign(new Error('Activity references a missing user or team'), { status: 404 });
  }
  if (!user.team || user.team.toString() !== team._id.toString()) {
    throw Object.assign(new Error('User does not belong to the specified team'), { status: 400 });
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid team input'), { status: 400 });
  }

  const { name, mascot, members } = input as {
    name?: unknown;
    mascot?: unknown;
    members?: unknown;
  };

  if (
    typeof name !== 'string'
    || name.trim().length === 0
    || typeof mascot !== 'string'
    || mascot.trim().length === 0
  ) {
    throw Object.assign(new Error('Invalid team input'), { status: 400 });
  }

  if (members !== undefined && !Array.isArray(members)) {
    throw Object.assign(new Error('Invalid team members'), { status: 400 });
  }

  const memberIds = (members as unknown[] | undefined) ?? [];
  if (
    memberIds.some((memberId) => typeof memberId !== 'string' || !mongoose.Types.ObjectId.isValid(memberId))
  ) {
    throw Object.assign(new Error('Invalid team member reference'), { status: 400 });
  }

  const uniqueMemberIds = [...new Set(memberIds as string[])];
  const users = await User.find({ _id: { $in: uniqueMemberIds } }).lean();
  if (users.length !== uniqueMemberIds.length) {
    throw Object.assign(new Error('Team references a missing user'), { status: 404 });
  }

  const team = await Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: uniqueMemberIds,
  });

  await Team.updateMany(
    { _id: { $ne: team._id }, members: { $in: uniqueMemberIds } },
    { $pull: { members: { $in: uniqueMemberIds } } },
  );

  await User.updateMany(
    { _id: { $in: uniqueMemberIds } },
    { $set: { team: team._id } },
  );

  return team;
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    {
      $group: {
        _id: '$team',
        totalPoints: { $sum: '$points' },
      },
    },
  ]);

  const rankedTotals = totals
    .map((entry: { _id: mongoose.Types.ObjectId; totalPoints: number }) => ({
      teamId: entry._id,
      totalPoints: entry.totalPoints,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints);

  const teamIds = rankedTotals.map((entry) => entry.teamId);
  const teams = await Team.find({ _id: { $in: teamIds } }).lean();
  const teamsById = new Map(teams.map((team) => [team._id.toString(), team]));

  return rankedTotals
    .filter((entry) => teamsById.has(entry.teamId.toString()))
    .map((entry, index) => {
      const team = teamsById.get(entry.teamId.toString());
      return {
        teamName: team?.name,
        totalPoints: entry.totalPoints,
        rank: index + 1,
      };
    });
}

export async function suggestWorkouts(userEmail: string) {
  if (
    typeof userEmail !== 'string'
    || userEmail.trim().length === 0
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail)
  ) {
    throw Object.assign(new Error('Invalid user email'), { status: 400 });
  }

  const user = await User.findOne({ email: userEmail.trim() }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const activities = await Activity.find({ user: user._id })
    .sort({ occurredAt: -1 })
    .limit(10)
    .select('type')
    .lean();

  const activityCounts = new Map<string, number>();
  for (const activity of activities) {
    const type = activity.type.toLowerCase();
    activityCounts.set(type, (activityCounts.get(type) ?? 0) + 1);
  }

  const mostFrequentType = [...activityCounts.entries()]
    .sort((a, b) => b[1] - a[1])[0]?.[0];

  const activityFocus = mostFrequentType === 'strength'
    ? 'strength'
    : mostFrequentType && ['run', 'cycle', 'walk', 'swim', 'endurance'].includes(mostFrequentType)
      ? 'endurance'
      : undefined;

  const focus = activityFocus ?? user.fitnessGoal;
  const workout = await Workout.findOne({ focus }).lean();
  if (!workout) {
    return [];
  }

  const reason = mostFrequentType
    ? `Matched from your ${mostFrequentType} activity and ${focus} fitness goal`
    : `Matched from your ${focus} fitness goal`;

  return [{ ...workout, reason }];
}

export { User };
