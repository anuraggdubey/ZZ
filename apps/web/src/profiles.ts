export type Profile = {
  id: string
  name: string
  avatar: number
  wins: number
  losses: number
  draws: number
  rating: number
  rank: number | null
}

export type Standings = { me: Profile; leaders: Profile[] }
