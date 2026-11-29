This is the final project repository for my Time Series Forecasting graduate course. 
For this final assignment, my team and I have to pretend we're on Shark Tank to raise funding for a time series application with an MVP. The first part of the assignment involves a presentation and the following deliverables:
1. Use Case? What are we trying to sell and to whom?
a. Who is the user we are building the product for? What does the user want to accomplish? v- Jobs to be Done
b. What data do we need to create a forecasting app/tool/product?
2. Why would somebody buy this product or service? Discovery Hypothesis
a. What is the value proposition? What problem does the product solve for customer?
b. What economic benefits can a customer expect? Time or money savings?
c. What makes the product better and different from best available alternatives?
d. What other products, services, or infrastructure is needed to get full value from the product?
3. Who are potential buyers of the product or service? Buyer Persona
4. Why should we trust the technology? Show how promising your forecasts are using backtesting. Weave your findings in the story for the presentation.

Part B is due later and is not a presentation. Based on feedback from part A, this includes:
1. Submit a video recording of your presentation. Each group sells their app/product and tires to secure funding - presentation and storytelling
2. Wireframe of your time series app using Balsamiq or any other tool of choice.
3. Jupyter notebook with the details about the data used for the analysis, insights generated, and forecasts created. 

My team is building a flu forecasting dashboard for hospital ED operations teams. The idea is that they could open it before a weekly planning meeting and see what the forecast for that week is. For example, a hospital planner sees that the models disagree about the next two weeks, checks how they performed during a previous surge, and then runs the high-demand scenario for their hospital. Now they can decide whether to bring the staffing and bed-capacity review forward.

For the modeling part, we want to do the following:
1. data exploration
2. data cleaning and eda using appropriate time series forecasting techniques
3. data preprocessing, such as stationarity checks, autocorrelation plots etc
4. modeling. trying several different models such as ets, traditional machine learning, arima/arimax/sarima. instead of relying on one model, we want 3 top models and show them all.
5. evaluation via backtesting. also, benchmarking. Since CDC FluSight already has multiple model submissions, we can use them to compare how well our model performs. epistorm (https://fluforecast.epistorm.org/)  is a good option for competitive analysis, especially for our pitch. 

A simple and informative dashboard is the baseline. I also want our product to have something that is missing in the other submissions since alot exist. Why do we even need our product given all these other tools exist? That is an important question to ask. 

The current dataset is NSSP Emergency Department (ED) Visit Trajectories by State and Sub-State Regions- COVID-19, Flu, RSV, Combined. This dataset provides the percentage of emergency department patient visits for the specified pathogen of all ED patient visits for the specified geographic part of the country that were observed for the given week from data submitted to the National Syndromic Surveillance Program (NSSP). In addition, the trend over time is characterized as increasing, decreasing or no change, with exceptions for when there are no data available, the data are too sparse, or there are not enough data to compute a trend. These data are to provide awareness of how the weekly trend is changing for the given geographic region. 
