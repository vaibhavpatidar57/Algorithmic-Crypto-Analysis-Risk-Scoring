import { useState, useMemo } from 'react'
import { 
  TrendingUp, 
  TrendingDown, 
  Shield, 
  AlertTriangle, 
  Clock, 
  DollarSign, 
  Activity,
  ChevronDown,
  Sparkles,
  Target,
  BarChart3,
  Info,
  LineChart,
  PieChart
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts'
import './App.css'

interface CryptoCoin {
  id: string
  name: string
  symbol: string
  icon: string
}

interface MarketData {
  current_price: number
  price_change_24h: number
  price_change_percentage_24h: number
  market_cap: number
  total_volume: number
  circulating_supply: number
  high_24h: number
  low_24h: number
  ath: number
  atl: number
}

interface HistoricalData {
  prices: [number, number][]
  market_caps: [number, number][]
  total_volumes: [number, number][]
}

interface RiskAnalysis {
  score: number
  recommendation: 'BUY' | 'SELL' | 'HOLD'
  duration: string
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH'
  marketSentiment: string
  reasons: string[]
  keyFactors: string[]
  volatilityMetrics: {
    volatility30d: number
    volatilityScore: number
    marketCapScore: number
    volumeScore: number
    trendScore: number
  }
}

interface ChartDataPoint {
  date: string
  price: number
  volume: number
}

const cryptoCoins: CryptoCoin[] = [
  { id: 'bitcoin', name: 'Bitcoin', symbol: 'BTC', icon: '₿' },
  { id: 'ethereum', name: 'Ethereum', symbol: 'ETH', icon: 'Ξ' },
  { id: 'binancecoin', name: 'BNB', symbol: 'BNB', icon: 'B' },
  { id: 'solana', name: 'Solana', symbol: 'SOL', icon: 'S' },
  { id: 'ripple', name: 'XRP', symbol: 'XRP', icon: 'X' },
  { id: 'cardano', name: 'Cardano', symbol: 'ADA', icon: 'A' },
  { id: 'dogecoin', name: 'Dogecoin', symbol: 'DOGE', icon: 'D' },
  { id: 'polkadot', name: 'Polkadot', symbol: 'DOT', icon: 'P' },
  { id: 'matic-network', name: 'Polygon', symbol: 'MATIC', icon: 'M' },
  { id: 'litecoin', name: 'Litecoin', symbol: 'LTC', icon: 'Ł' },
  { id: 'chainlink', name: 'Chainlink', symbol: 'LINK', icon: 'L' },
  { id: 'avalanche-2', name: 'Avalanche', symbol: 'AVAX', icon: 'A' },
  { id: 'uniswap', name: 'Uniswap', symbol: 'UNI', icon: 'U' },
  { id: 'cosmos', name: 'Cosmos', symbol: 'ATOM', icon: 'C' },
  { id: 'stellar', name: 'Stellar', symbol: 'XLM', icon: 'X' },
]

// CoinGecko API functions
const fetchMarketData = async (coinId: string): Promise<MarketData | null> => {
  try {
    const response = await fetch(
      `https://api.coingecko.com/api/v3/coins/${coinId}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`
    )
    if (!response.ok) throw new Error('Failed to fetch market data')
    const data = await response.json()
    return {
      current_price: data.market_data.current_price.usd,
      price_change_24h: data.market_data.price_change_24h_in_currency?.usd || 0,
      price_change_percentage_24h: data.market_data.price_change_percentage_24h || 0,
      market_cap: data.market_data.market_cap.usd,
      total_volume: data.market_data.total_volume.usd,
      circulating_supply: data.market_data.circulating_supply,
      high_24h: data.market_data.high_24h.usd,
      low_24h: data.market_data.low_24h.usd,
      ath: data.market_data.ath.usd,
      atl: data.market_data.atl.usd,
    }
  } catch (error) {
    console.error('Error fetching market data:', error)
    return null
  }
}

const fetchHistoricalData = async (coinId: string, days: number): Promise<HistoricalData | null> => {
  try {
    const response = await fetch(
      `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart?vs_currency=usd&days=${days}`
    )
    if (!response.ok) throw new Error('Failed to fetch historical data')
    return await response.json()
  } catch (error) {
    console.error('Error fetching historical data:', error)
    return null
  }
}

// Calculate standard deviation (volatility)
const calculateVolatility = (prices: number[]): number => {
  if (prices.length < 2) return 0
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length
  const squaredDiffs = prices.map(price => Math.pow(price - mean, 2))
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / prices.length
  return Math.sqrt(variance)
}

// Calculate volatility as percentage of mean price
const calculateVolatilityPercentage = (prices: number[]): number => {
  if (prices.length < 2) return 0
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length
  const volatility = calculateVolatility(prices)
  return (volatility / mean) * 100
}

// Risk calculation formula
const calculateRiskScore = (
  volatility30d: number,
  marketCap: number,
  volume: number,
  priceChange24h: number,
  prices: number[]
): RiskAnalysis => {
  // 1. Volatility Score (40% weight) - Lower volatility = higher score
  // Volatility < 3% = excellent (100), 3-8% = good (70-100), 8-15% = moderate (40-70), >15% = high risk (0-40)
  let volatilityScore: number
  if (volatility30d < 3) volatilityScore = 100
  else if (volatility30d < 8) volatilityScore = 70 + (8 - volatility30d) * (30 / 5)
  else if (volatility30d < 15) volatilityScore = 40 + (15 - volatility30d) * (30 / 7)
  else volatilityScore = Math.max(0, 40 - (volatility30d - 15) * 2)

  // 2. Market Cap Score (25% weight) - Higher market cap = higher score
  // >$500B = excellent (100), $100B-500B = good (80-100), $10B-100B = moderate (50-80), <$10B = lower (0-50)
  let marketCapScore: number
  if (marketCap > 500000000000) marketCapScore = 100
  else if (marketCap > 100000000000) marketCapScore = 80 + (marketCap - 100000000000) / 400000000000 * 20
  else if (marketCap > 10000000000) marketCapScore = 50 + (marketCap - 10000000000) / 90000000000 * 30
  else marketCapScore = Math.max(0, marketCap / 10000000000 * 50)

  // 3. Volume Score (20% weight) - Higher volume relative to market cap = better liquidity
  const volumeToMarketCap = volume / marketCap
  let volumeScore: number
  if (volumeToMarketCap > 0.1) volumeScore = 100
  else if (volumeToMarketCap > 0.05) volumeScore = 70 + (volumeToMarketCap - 0.05) / 0.05 * 30
  else if (volumeToMarketCap > 0.02) volumeScore = 40 + (volumeToMarketCap - 0.02) / 0.03 * 30
  else volumeScore = Math.max(0, volumeToMarketCap / 0.02 * 40)

  // 4. Trend Score (15% weight) - Based on recent price momentum and consistency
  // Calculate price trend over the period
  const firstPrice = prices[0]
  const lastPrice = prices[prices.length - 1]
  const overallChange = ((lastPrice - firstPrice) / firstPrice) * 100
  
  // Also consider 24h change
  const recentMomentum = priceChange24h
  
  let trendScore: number
  if (overallChange > 20 && recentMomentum > 0) trendScore = 90
  else if (overallChange > 10 && recentMomentum > -5) trendScore = 80
  else if (overallChange > -5 && recentMomentum > -10) trendScore = 70
  else if (overallChange > -15) trendScore = 50
  else trendScore = Math.max(20, 50 + overallChange)

  // Calculate weighted final score
  const finalScore = Math.round(
    volatilityScore * 0.40 +
    marketCapScore * 0.25 +
    volumeScore * 0.20 +
    trendScore * 0.15
  )

  // Determine recommendation
  let recommendation: 'BUY' | 'SELL' | 'HOLD'
  let duration: string
  let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH'

  if (finalScore >= 75) {
    recommendation = 'BUY'
    riskLevel = 'LOW'
    duration = volatility30d < 5 ? 'Long-term (6-12 months)' : 'Medium-term (3-6 months)'
  } else if (finalScore >= 55) {
    recommendation = 'HOLD'
    riskLevel = 'MEDIUM'
    duration = 'Medium-term (2-6 months)'
  } else if (finalScore >= 40) {
    recommendation = 'HOLD'
    riskLevel = 'MEDIUM'
    duration = 'Short-term (1-3 months)'
  } else {
    recommendation = 'SELL'
    riskLevel = 'HIGH'
    duration = 'Not recommended for new positions'
  }

  // Generate market sentiment
  let marketSentiment: string
  if (overallChange > 30 && recentMomentum > 5) {
    marketSentiment = 'Very Bullish - Strong upward momentum with positive sentiment'
  } else if (overallChange > 10 && recentMomentum > -2) {
    marketSentiment = 'Bullish - Steady growth with healthy market conditions'
  } else if (overallChange > -10 && recentMomentum > -5) {
    marketSentiment = 'Neutral - Consolidating with mixed signals'
  } else if (overallChange > -25) {
    marketSentiment = 'Bearish - Downward pressure with caution advised'
  } else {
    marketSentiment = 'Very Bearish - Significant decline, high risk environment'
  }

  // Generate reasons based on metrics
  const reasons: string[] = []
  
  if (volatility30d < 5) {
    reasons.push(`Low volatility (${volatility30d.toFixed(2)}%) indicates price stability`)
  } else if (volatility30d > 12) {
    reasons.push(`High volatility (${volatility30d.toFixed(2)}%) suggests significant price swings`)
  } else {
    reasons.push(`Moderate volatility (${volatility30d.toFixed(2)}%) shows balanced risk`)
  }

  if (marketCap > 100000000000) {
    reasons.push(`Large market cap ($${(marketCap / 1e9).toFixed(1)}B) provides stability`)
  } else if (marketCap < 10000000000) {
    reasons.push(`Small market cap ($${(marketCap / 1e9).toFixed(1)}B) increases risk`)
  }

  if (volumeToMarketCap > 0.08) {
    reasons.push('High trading volume ensures good liquidity')
  } else if (volumeToMarketCap < 0.03) {
    reasons.push('Low trading volume may cause slippage on large orders')
  }

  if (overallChange > 15) {
    reasons.push(`Strong ${overallChange > 0 ? 'upward' : 'downward'} trend over the period`)
  }

  if (recentMomentum > 5) {
    reasons.push('Positive 24h momentum indicates buying interest')
  } else if (recentMomentum < -8) {
    reasons.push('Negative 24h momentum shows selling pressure')
  }

  // Add generic reasons to reach 5 items
  const genericReasons = [
    'Market correlation with major cryptocurrencies',
    'Regulatory environment remains a factor',
    'Technology development and adoption rate',
    'Competitive positioning in the market',
    'Macroeconomic conditions affecting crypto markets'
  ]
  
  while (reasons.length < 5) {
    reasons.push(genericReasons[reasons.length])
  }

  // Key factors to watch
  const keyFactors = [
    `Monitor volatility trends (current: ${volatility30d.toFixed(2)}%)`,
    `Watch support/resistance levels around $${prices[prices.length - 1].toFixed(2)}`,
    `Track volume changes for liquidity signals`,
    `Observe Bitcoin correlation for market direction`
  ]

  return {
    score: Math.min(100, Math.max(0, finalScore)),
    recommendation,
    duration,
    riskLevel,
    marketSentiment,
    reasons: reasons.slice(0, 5),
    keyFactors,
    volatilityMetrics: {
      volatility30d,
      volatilityScore: Math.round(volatilityScore),
      marketCapScore: Math.round(marketCapScore),
      volumeScore: Math.round(volumeScore),
      trendScore: Math.round(trendScore)
    }
  }
}

// Format numbers
const formatPrice = (price: number): string => {
  if (price >= 1000) {
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }
  return price.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 })
}

const formatCurrency = (value: number): string => {
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`
  return `$${value.toFixed(2)}`
}

const formatSupply = (value: number): string => {
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`
  return value.toLocaleString()
}

function App() {
  const [selectedCoin, setSelectedCoin] = useState<CryptoCoin | null>(null)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [marketData, setMarketData] = useState<MarketData | null>(null)
  const [historicalData, setHistoricalData] = useState<HistoricalData | null>(null)
  const [analysis, setAnalysis] = useState<RiskAnalysis | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [chartDays, setChartDays] = useState(30)
  const [isLoadingChart, setIsLoadingChart] = useState(false)

  const filteredCoins = cryptoCoins.filter(coin => 
    coin.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    coin.symbol.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleCoinSelect = (coin: CryptoCoin) => {
    setSelectedCoin(coin)
    setIsDropdownOpen(false)
    setAnalysis(null)
    setMarketData(null)
    setHistoricalData(null)
    setSearchQuery('')
  }

  const handleAnalyze = async () => {
    if (!selectedCoin) {
      toast.error('Please select a cryptocurrency first')
      return
    }
    
    setIsAnalyzing(true)
    try {
      // Fetch market data
      const marketDataResult = await fetchMarketData(selectedCoin.id)
      if (!marketDataResult) {
        toast.error('Failed to fetch market data. Please try again.')
        setIsAnalyzing(false)
        return
      }
      setMarketData(marketDataResult)

      // Fetch historical data for volatility calculation
      const historicalResult = await fetchHistoricalData(selectedCoin.id, 30)
      if (!historicalResult) {
        toast.error('Failed to fetch historical data. Please try again.')
        setIsAnalyzing(false)
        return
      }
      setHistoricalData(historicalResult)

      // Calculate risk analysis
      const prices = historicalResult.prices.map(p => p[1])
      const volatility30d = calculateVolatilityPercentage(prices)
      
      const riskAnalysis = calculateRiskScore(
        volatility30d,
        marketDataResult.market_cap,
        marketDataResult.total_volume,
        marketDataResult.price_change_percentage_24h,
        prices
      )
      
      setAnalysis(riskAnalysis)
      toast.success(`Analysis complete for ${selectedCoin.name}`)
    } catch (error) {
      toast.error('Analysis failed. Please try again.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleChartDaysChange = async (days: number) => {
    if (!selectedCoin) return
    setChartDays(days)
    setIsLoadingChart(true)
    
    try {
      const historicalResult = await fetchHistoricalData(selectedCoin.id, days)
      if (historicalResult) {
        setHistoricalData(historicalResult)
      }
    } catch (error) {
      toast.error('Failed to update chart')
    } finally {
      setIsLoadingChart(false)
    }
  }

  const chartData: ChartDataPoint[] = useMemo(() => {
    if (!historicalData) return []
    return historicalData.prices.map((price, index) => ({
      date: new Date(price[0]).toLocaleDateString('en-US', { 
        month: 'short', 
        day: chartDays <= 7 ? 'numeric' : undefined 
      }),
      price: price[1],
      volume: historicalData.total_volumes[index]?.[1] || 0
    }))
  }, [historicalData, chartDays])

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-emerald-400'
    if (score >= 50) return 'text-yellow-400'
    return 'text-red-400'
  }

  const getScoreBg = (score: number) => {
    if (score >= 70) return 'from-emerald-500/20 to-emerald-600/10'
    if (score >= 50) return 'from-yellow-500/20 to-yellow-600/10'
    return 'from-red-500/20 to-red-600/10'
  }

  const getRecommendationColor = (rec: string) => {
    switch (rec) {
      case 'BUY': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
      case 'SELL': return 'bg-red-500/20 text-red-400 border-red-500/30'
      default: return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
    }
  }

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'LOW': return 'text-emerald-400'
      case 'HIGH': return 'text-red-400'
      default: return 'text-yellow-400'
    }
  }

  const getScoreCircle = (score: number) => {
    const radius = 80
    const circumference = 2 * Math.PI * radius
    const offset = circumference - (score / 100) * circumference
    return { radius, circumference, offset }
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      {/* Header */}
      <header className="max-w-6xl mx-auto mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold gradient-text">Crypto Risk Calculator</h1>
            <p className="text-muted-foreground text-sm">Live Market Data & AI-Powered Risk Analysis</p>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto space-y-6">
        {/* Input Section */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-emerald-400" />
              Select Cryptocurrency
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Custom Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-secondary/50 border border-border hover:border-emerald-500/50 transition-colors"
              >
                {selectedCoin ? (
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-lg font-bold">
                      {selectedCoin.icon}
                    </span>
                    <div className="text-left">
                      <p className="font-semibold">{selectedCoin.name}</p>
                      <p className="text-sm text-muted-foreground">{selectedCoin.symbol}</p>
                    </div>
                  </div>
                ) : (
                  <span className="text-muted-foreground">Choose a cryptocurrency...</span>
                )}
                <ChevronDown className={`w-5 h-5 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isDropdownOpen && (
                <div className="absolute z-50 w-full mt-2 p-2 rounded-xl bg-card border border-border shadow-2xl max-h-80 overflow-auto">
                  <input
                    type="text"
                    placeholder="Search coins..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full p-3 mb-2 rounded-lg bg-secondary/50 border border-border focus:border-emerald-500/50 outline-none"
                    autoFocus
                  />
                  <div className="space-y-1">
                    {filteredCoins.map((coin) => (
                      <button
                        key={coin.id}
                        onClick={() => handleCoinSelect(coin)}
                        className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-secondary/80 transition-colors text-left"
                      >
                        <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500/50 to-cyan-500/50 flex items-center justify-center text-sm font-bold">
                          {coin.icon}
                        </span>
                        <div>
                          <p className="font-medium">{coin.name}</p>
                          <p className="text-xs text-muted-foreground">{coin.symbol}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Button
              onClick={handleAnalyze}
              disabled={!selectedCoin || isAnalyzing}
              className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-600 hover:to-cyan-600 transition-all"
            >
              {isAnalyzing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                  Fetching Live Data...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 mr-2" />
                  Analyze Risk Score
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Live Market Data */}
        {marketData && selectedCoin && (
          <Card className="glass-card animate-in fade-in slide-in-from-bottom-4 duration-500">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-cyan-400" />
                Live Market Data
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">Price</p>
                  <p className="text-2xl font-bold">${formatPrice(marketData.current_price)}</p>
                </div>
                <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">24h Change</p>
                  <p className={`text-2xl font-bold flex items-center gap-1 ${
                    marketData.price_change_percentage_24h >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}>
                    {marketData.price_change_percentage_24h >= 0 ? (
                      <TrendingUp className="w-5 h-5" />
                    ) : (
                      <TrendingDown className="w-5 h-5" />
                    )}
                    {marketData.price_change_percentage_24h >= 0 ? '+' : ''}
                    {marketData.price_change_percentage_24h.toFixed(2)}%
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">Market Cap</p>
                  <p className="text-2xl font-bold">{formatCurrency(marketData.market_cap)}</p>
                </div>
                <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">24h Volume</p>
                  <p className="text-2xl font-bold">{formatCurrency(marketData.total_volume)}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">Circulating Supply</p>
                  <p className="text-xl font-semibold">{formatSupply(marketData.circulating_supply)}</p>
                </div>
                <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">24h High</p>
                  <p className="text-xl font-semibold text-emerald-400">${formatPrice(marketData.high_24h)}</p>
                </div>
                <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">24h Low</p>
                  <p className="text-xl font-semibold text-red-400">${formatPrice(marketData.low_24h)}</p>
                </div>
                <div className="p-4 rounded-xl bg-secondary/30 border border-border">
                  <p className="text-sm text-muted-foreground mb-1">All Time High</p>
                  <p className="text-xl font-semibold">${formatPrice(marketData.ath)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Price Chart */}
        {chartData.length > 0 && (
          <Card className="glass-card animate-in fade-in slide-in-from-bottom-4 duration-500">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <LineChart className="w-5 h-5 text-purple-400" />
                Price History
              </CardTitle>
              <div className="flex gap-2">
                {[7, 30, 90, 365].map((days) => (
                  <button
                    key={days}
                    onClick={() => handleChartDaysChange(days)}
                    disabled={isLoadingChart}
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                      chartDays === days
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-secondary/50 text-muted-foreground hover:text-foreground border border-border'
                    }`}
                  >
                    {days === 365 ? '1Y' : `${days}D`}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingChart ? (
                <div className="h-64 flex items-center justify-center">
                  <div className="w-8 h-8 border-2 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                      <XAxis 
                        dataKey="date" 
                        stroke="rgba(255,255,255,0.3)"
                        tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}
                      />
                      <YAxis 
                        stroke="rgba(255,255,255,0.3)"
                        tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}
                        tickFormatter={(value) => `$${value >= 1000 ? (value/1000).toFixed(1) + 'k' : value}`}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'rgba(15, 23, 42, 0.9)', 
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '8px'
                        }}
                        formatter={(value: number) => [`$${formatPrice(value)}`, 'Price']}
                      />
                      <Area 
                        type="monotone" 
                        dataKey="price" 
                        stroke="#10b981" 
                        strokeWidth={2}
                        fillOpacity={1} 
                        fill="url(#colorPrice)" 
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Risk Analysis Results */}
        {analysis && selectedCoin && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Score Card */}
            <Card className={`glass-card bg-gradient-to-br ${getScoreBg(analysis.score)}`}>
              <CardContent className="p-8">
                <div className="flex flex-col md:flex-row items-center gap-8">
                  {/* Score Gauge */}
                  <div className="relative">
                    <svg width="200" height="200" className="transform -rotate-90">
                      <circle
                        cx="100"
                        cy="100"
                        r={getScoreCircle(analysis.score).radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="12"
                        className="text-secondary"
                      />
                      <circle
                        cx="100"
                        cy="100"
                        r={getScoreCircle(analysis.score).radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={getScoreCircle(analysis.score).circumference}
                        strokeDashoffset={getScoreCircle(analysis.score).offset}
                        className={`score-ring ${getScoreColor(analysis.score)}`}
                        style={{
                          filter: `drop-shadow(0 0 10px currentColor)`
                        }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className={`text-5xl font-bold ${getScoreColor(analysis.score)}`}>
                        {analysis.score}
                      </span>
                      <span className="text-sm text-muted-foreground mt-1">/ 100</span>
                    </div>
                  </div>

                  {/* Score Details */}
                  <div className="flex-1 text-center md:text-left">
                    <h2 className="text-2xl font-bold mb-2">{selectedCoin.name} Analysis</h2>
                    <div className="flex flex-wrap justify-center md:justify-start gap-3 mb-4">
                      <Badge className={`px-4 py-2 text-lg font-bold ${getRecommendationColor(analysis.recommendation)}`}>
                        {analysis.recommendation === 'BUY' && <TrendingUp className="w-4 h-4 mr-1" />}
                        {analysis.recommendation === 'SELL' && <TrendingDown className="w-4 h-4 mr-1" />}
                        {analysis.recommendation === 'HOLD' && <Activity className="w-4 h-4 mr-1" />}
                        {analysis.recommendation}
                      </Badge>
                      <Badge variant="outline" className="px-4 py-2">
                        <Clock className="w-4 h-4 mr-1" />
                        {analysis.duration}
                      </Badge>
                    </div>
                    <p className="text-lg">
                      Risk Level: <span className={`font-bold ${getRiskColor(analysis.riskLevel)}`}>{analysis.riskLevel}</span>
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Risk Breakdown */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PieChart className="w-5 h-5 text-orange-400" />
                  Risk Score Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-secondary/30 border border-border text-center">
                    <p className="text-sm text-muted-foreground mb-2">Volatility (40%)</p>
                    <div className="relative w-20 h-20 mx-auto mb-2">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="6" className="text-secondary" />
                        <circle 
                          cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="6" 
                          strokeLinecap="round"
                          strokeDasharray={220}
                          strokeDashoffset={220 - (analysis.volatilityMetrics.volatilityScore / 100) * 220}
                          className={analysis.volatilityMetrics.volatilityScore >= 70 ? 'text-emerald-400' : analysis.volatilityMetrics.volatilityScore >= 50 ? 'text-yellow-400' : 'text-red-400'}
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-lg font-bold">{analysis.volatilityMetrics.volatilityScore}</span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">{analysis.volatilityMetrics.volatility30d.toFixed(2)}% vol</p>
                  </div>
                  
                  <div className="p-4 rounded-xl bg-secondary/30 border border-border text-center">
                    <p className="text-sm text-muted-foreground mb-2">Market Cap (25%)</p>
                    <div className="relative w-20 h-20 mx-auto mb-2">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="6" className="text-secondary" />
                        <circle 
                          cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="6" 
                          strokeLinecap="round"
                          strokeDasharray={220}
                          strokeDashoffset={220 - (analysis.volatilityMetrics.marketCapScore / 100) * 220}
                          className={analysis.volatilityMetrics.marketCapScore >= 70 ? 'text-emerald-400' : analysis.volatilityMetrics.marketCapScore >= 50 ? 'text-yellow-400' : 'text-red-400'}
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-lg font-bold">{analysis.volatilityMetrics.marketCapScore}</span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">Size stability</p>
                  </div>
                  
                  <div className="p-4 rounded-xl bg-secondary/30 border border-border text-center">
                    <p className="text-sm text-muted-foreground mb-2">Volume (20%)</p>
                    <div className="relative w-20 h-20 mx-auto mb-2">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="6" className="text-secondary" />
                        <circle 
                          cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="6" 
                          strokeLinecap="round"
                          strokeDasharray={220}
                          strokeDashoffset={220 - (analysis.volatilityMetrics.volumeScore / 100) * 220}
                          className={analysis.volatilityMetrics.volumeScore >= 70 ? 'text-emerald-400' : analysis.volatilityMetrics.volumeScore >= 50 ? 'text-yellow-400' : 'text-red-400'}
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-lg font-bold">{analysis.volatilityMetrics.volumeScore}</span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">Liquidity score</p>
                  </div>
                  
                  <div className="p-4 rounded-xl bg-secondary/30 border border-border text-center">
                    <p className="text-sm text-muted-foreground mb-2">Trend (15%)</p>
                    <div className="relative w-20 h-20 mx-auto mb-2">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="6" className="text-secondary" />
                        <circle 
                          cx="40" cy="40" r="35" fill="none" stroke="currentColor" strokeWidth="6" 
                          strokeLinecap="round"
                          strokeDasharray={220}
                          strokeDashoffset={220 - (analysis.volatilityMetrics.trendScore / 100) * 220}
                          className={analysis.volatilityMetrics.trendScore >= 70 ? 'text-emerald-400' : analysis.volatilityMetrics.trendScore >= 50 ? 'text-yellow-400' : 'text-red-400'}
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-lg font-bold">{analysis.volatilityMetrics.trendScore}</span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">Price momentum</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Market Sentiment */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-cyan-400" />
                  Market Sentiment
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg">{analysis.marketSentiment}</p>
              </CardContent>
            </Card>

            {/* Investment Reasons */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Info className="w-5 h-5 text-emerald-400" />
                  Why {analysis.recommendation === 'BUY' ? 'Invest' : analysis.recommendation === 'SELL' ? 'Avoid' : 'Hold'}?
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {analysis.reasons.map((reason, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 ${
                        analysis.recommendation === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' :
                        analysis.recommendation === 'SELL' ? 'bg-red-500/20 text-red-400' :
                        'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        {index + 1}
                      </span>
                      <span className="text-muted-foreground">{reason}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Key Factors */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-purple-400" />
                  Key Factors to Watch
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {analysis.keyFactors.map((factor, index) => (
                    <div key={index} className="flex items-center gap-3 p-4 rounded-lg bg-secondary/30 border border-border">
                      <div className="w-2 h-2 rounded-full bg-purple-400" />
                      <span className="text-sm">{factor}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Disclaimer */}
            <div className="flex items-start gap-3 p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20">
              <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-muted-foreground">
                <p className="font-semibold text-yellow-400 mb-1">Investment Disclaimer</p>
                <p>This analysis uses real market data from CoinGecko API but is for informational purposes only. 
                Cryptocurrency investments carry significant risks. Always conduct your own research and consider 
                consulting with a financial advisor before making investment decisions. Past performance does not 
                guarantee future results.</p>
              </div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!analysis && !isAnalyzing && (
          <div className="text-center py-16">
            <div className="w-24 h-24 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 flex items-center justify-center">
              <DollarSign className="w-12 h-12 text-emerald-400" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Ready to Analyze</h3>
            <p className="text-muted-foreground max-w-md mx-auto">
              Select a cryptocurrency and click "Analyze Risk Score" to get real-time market data, 
              volatility analysis, and AI-powered investment insights.
            </p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto mt-12 pt-8 border-t border-border">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
          <p>Powered by CoinGecko API • Real-time Market Analysis</p>
          <p>Not financial advice • DYOR</p>
        </div>
      </footer>
    </div>
  )
}

export default App
